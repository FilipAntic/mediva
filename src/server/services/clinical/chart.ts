import { tenantDb } from "../../db/tenant-db";
import { assertPermission, type TenantContext } from "../../auth/context";
import { audit } from "../../audit";
import { conflict, notFound, validationError } from "../../errors";
import { parseInput } from "../../validate";
import { entryStatusSchema, odontogramEntrySchema } from "@/lib/validation";
import { requirePatient } from "./common";

/**
 * Odontogram = recorded findings (OdontogramEntry) + planned work (open plan items with a tooth)
 * + completed work (non-voided treatments with a tooth). Nothing is duplicated between tables.
 */
export async function getChart(ctx: TenantContext, patientId: string) {
  assertPermission(ctx, "clinical.read");
  const db = tenantDb(ctx.tenantId);
  await requirePatient(db, patientId);
  const [entries, planItems, treatments] = await Promise.all([
    db.odontogramEntry.findMany({ where: { patientId }, orderBy: { recordedAt: "desc" } }),
    db.treatmentPlanItem.findMany({
      where: { plan: { patientId, status: "active" }, status: { in: ["planned", "in_progress", "postponed"] }, toothNumber: { not: null } },
      include: { plan: { select: { id: true, title: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.treatment.findMany({ where: { patientId, voidedAt: null, toothNumber: { not: null } }, orderBy: { performedAt: "desc" } }),
  ]);
  return { entries, planItems, treatments };
}

export async function addOdontogramEntry(ctx: TenantContext, patientId: string, raw: unknown) {
  assertPermission(ctx, "clinical.write");
  const input = parseInput(odontogramEntrySchema, raw);
  const db = tenantDb(ctx.tenantId);
  await requirePatient(db, patientId);
  if (input.visitId) {
    const visit = await db.visit.findUnique({ where: { id: input.visitId }, select: { patientId: true } });
    if (!visit || visit.patientId !== patientId) throw validationError({ visitId: "Poseta ne pripada pacijentu." });
  }
  return db.$transaction(async (tx) => {
    const entry = await tx.odontogramEntry.create({
      data: {
        tenantId: ctx.tenantId,
        patientId,
        toothNumber: input.toothNumber,
        surfaces: input.surfaces,
        category: input.category,
        finding: input.finding,
        note: input.note,
        visitId: input.visitId,
        recordedById: ctx.userId,
      },
    });
    await audit(ctx, {
      action: "clinical.chart_entry_added",
      entityType: "Patient",
      entityId: patientId,
      metadata: { entryId: entry.id, tooth: input.toothNumber, finding: input.finding },
    }, tx);
    return entry;
  });
}

/** Resolve (no longer present) or mark as entered in error. Entries are never deleted. */
export async function changeOdontogramEntryStatus(ctx: TenantContext, entryId: string, raw: unknown) {
  assertPermission(ctx, "clinical.write");
  const input = parseInput(entryStatusSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const entry = await db.odontogramEntry.findUnique({ where: { id: entryId } });
  if (!entry) throw notFound("Nalaz nije pronađen.");
  if (entry.status !== "active") throw conflict("Nalaz je već zatvoren.");
  return db.$transaction(async (tx) => {
    const updated = await tx.odontogramEntry.update({
      where: { id: entryId },
      data: { status: input.status, statusReason: input.reason, statusChangedAt: new Date(), statusChangedById: ctx.userId },
    });
    await audit(ctx, {
      action: "clinical.chart_entry_status",
      entityType: "Patient",
      entityId: entry.patientId,
      metadata: { entryId, status: input.status },
    }, tx);
    return updated;
  });
}
