import { tenantDb, type TenantTx } from "../../db/tenant-db";
import { assertPermission, type TenantContext } from "../../auth/context";
import { audit } from "../../audit";
import { conflict, notFound, validationError } from "../../errors";
import { parseInput } from "../../validate";
import { resolveLocationId } from "../locations";
import { requirePatient } from "../clinical/common";
import { allocateProtocolNumber } from "./numbering";
import { refreshProtocolStatus, requireOpenProtocol } from "./common";
import { labAddAnalysesSchema, labCancelAnalysisSchema, labProtocolDetailsSchema, labProtocolCreateSchema, voidSchema } from "@/lib/validation";
import { protocolYear } from "@/lib/lab/protocol-number";

/** Test types that can be ordered now, in the order asked for; unknown, inactive or archive-only ones are rejected. */
async function orderableTestTypes(tx: TenantTx, ids: readonly string[]) {
  const found = await tx.labTestType.findMany({ where: { id: { in: [...ids] }, active: true, kind: "culture" } });
  const byId = new Map(found.map((t) => [t.id, t]));
  if (ids.some((id) => !byId.has(id))) throw validationError({ testTypeIds: "Izabrana analiza nije dostupna." });
  return ids.map((id) => byId.get(id)!);
}

export async function createLabProtocol(ctx: TenantContext, raw: unknown, now = new Date()) {
  assertPermission(ctx, "lab.write");
  const input = parseInput(labProtocolCreateSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const patient = await requirePatient(db, input.patientId);
  if (patient.archivedAt) throw conflict("Pacijent je arhiviran.");
  const locationId = await resolveLocationId(ctx, input.locationId);
  const year = protocolYear(now, ctx.timezone);
  return db.$transaction(async (tx) => {
    const testTypes = await orderableTestTypes(tx, input.testTypeIds);
    const number = await allocateProtocolNumber(tx, ctx.tenantId, locationId, year);
    const protocol = await tx.labProtocol.create({
      data: {
        tenantId: ctx.tenantId, locationId, year, number, patientId: input.patientId,
        diagnosis: input.diagnosis, isPregnant: input.isPregnant, referredBy: input.referredBy, createdById: ctx.userId,
        createdAt: now,
      },
    });
    await tx.labAnalysis.createMany({
      data: testTypes.map((t, index) => ({
        tenantId: ctx.tenantId, protocolId: protocol.id, testTypeId: t.id, price: t.price, sortOrder: index,
      })),
    });
    await audit(ctx, {
      action: "lab.protocol_created", entityType: "LabProtocol", entityId: protocol.id,
      metadata: { number, year, locationId, analyses: testTypes.length },
    }, tx);
    return protocol;
  });
}

/**
 * Corrects the protocol's own data (diagnosis, who referred, pregnancy). Pregnancy belongs to the protocol, not
 * the patient: it is true for this visit only. The audit log lists which fields changed, not their values.
 */
export async function updateLabProtocolDetails(ctx: TenantContext, protocolId: string, raw: unknown) {
  assertPermission(ctx, "lab.write");
  const input = parseInput(labProtocolDetailsSchema, raw);
  await tenantDb(ctx.tenantId).$transaction(async (tx) => {
    const before = await requireOpenProtocol(tx, protocolId);
    const changed = (Object.keys(input) as (keyof typeof input)[]).filter((k) => before[k] !== input[k]);
    if (changed.length === 0) return;
    await tx.labProtocol.update({ where: { id: protocolId }, data: input });
    await audit(ctx, { action: "lab.protocol_updated", entityType: "LabProtocol", entityId: protocolId, metadata: { fields: changed } }, tx);
  });
}

/** Adds several analyses to an open protocol at once (the "Dodaj analize" picker). */
export async function addLabAnalyses(ctx: TenantContext, protocolId: string, raw: unknown, now = new Date()) {
  assertPermission(ctx, "lab.write");
  const { testTypeIds } = parseInput(labAddAnalysesSchema, raw);
  return tenantDb(ctx.tenantId).$transaction(async (tx) => {
    await requireOpenProtocol(tx, protocolId);
    const testTypes = await orderableTestTypes(tx, testTypeIds);
    const start = await tx.labAnalysis.count({ where: { protocolId } });
    await tx.labAnalysis.createMany({
      data: testTypes.map((t, i) => ({ tenantId: ctx.tenantId, protocolId, testTypeId: t.id, price: t.price, sortOrder: start + i })),
    });
    await refreshProtocolStatus(tx, protocolId, now);
    await audit(ctx, { action: "lab.analysis_added", entityType: "LabProtocol", entityId: protocolId, metadata: { count: testTypes.length } }, tx);
    return testTypes.length;
  });
}

/** Removes an analysis that has no result yet. It stays in the database (cancelled), never deleted. */
export async function cancelLabAnalysis(ctx: TenantContext, analysisId: string, raw: unknown, now = new Date()) {
  assertPermission(ctx, "lab.write");
  const { reason } = parseInput(labCancelAnalysisSchema, raw);
  await tenantDb(ctx.tenantId).$transaction(async (tx) => {
    const analysis = await tx.labAnalysis.findUnique({ where: { id: analysisId } });
    if (!analysis) throw notFound("Analiza nije pronađena.");
    await requireOpenProtocol(tx, analysis.protocolId);
    if (analysis.cancelledAt) throw conflict("Analiza je već uklonjena.");
    if (analysis.result || analysis.doneAt) throw conflict("Analiza ima rezultat i ne može se ukloniti. Stornirajte ceo protokol ako je potrebno.");
    await tx.labAnalysis.update({ where: { id: analysisId }, data: { cancelledAt: now, cancelledById: ctx.userId, cancelReason: reason } });
    await refreshProtocolStatus(tx, analysis.protocolId, now);
    await audit(ctx, { action: "lab.analysis_cancelled", entityType: "LabProtocol", entityId: analysis.protocolId, metadata: { analysisId } }, tx);
  });
}

/** Cancels a whole protocol with a reason. Its number stays used and it stays in the protocol book. */
export async function cancelLabProtocol(ctx: TenantContext, protocolId: string, raw: unknown, now = new Date()) {
  assertPermission(ctx, "lab.write");
  const { reason } = parseInput(voidSchema, raw);
  await tenantDb(ctx.tenantId).$transaction(async (tx) => {
    await requireOpenProtocol(tx, protocolId);
    await tx.labProtocol.update({
      where: { id: protocolId },
      data: { status: "cancelled", cancelledAt: now, cancelledById: ctx.userId, cancelReason: reason },
    });
    await audit(ctx, { action: "lab.protocol_cancelled", entityType: "LabProtocol", entityId: protocolId }, tx);
  });
}

export async function getLabProtocol(ctx: TenantContext, protocolId: string) {
  assertPermission(ctx, "lab.read");
  const protocol = await tenantDb(ctx.tenantId).labProtocol.findUnique({
    where: { id: protocolId },
    include: {
      location: { select: { id: true, name: true } },
      patient: { select: { id: true, patientNumber: true, firstName: true, lastName: true, dateOfBirth: true, sex: true, email: true } },
      analyses: {
        orderBy: { sortOrder: "asc" },
        include: {
          testType: { select: { id: true, code: true, name: true, groupName: true, kind: true } },
          isolates: { orderBy: { sortOrder: "asc" }, include: { susceptibilities: { orderBy: { antibioticName: "asc" } } } },
        },
      },
    },
  });
  if (!protocol) throw notFound("Protokol nije pronađen.");
  return protocol;
}
