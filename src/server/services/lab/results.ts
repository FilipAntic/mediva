import { tenantDb } from "../../db/tenant-db";
import { assertPermission, type TenantContext } from "../../auth/context";
import { audit } from "../../audit";
import { conflict, validationError } from "../../errors";
import { parseInput } from "../../validate";
import { refreshProtocolStatus, requireChangeableAnalysis } from "./common";
import { labResultSchema } from "@/lib/validation";

/**
 * Saves (or replaces) the result of an analysis: negative or positive, comment, Biohem's "Direktiva",
 * and for a positive culture the isolated organisms with their antibiograms. A finished analysis must be
 * reopened first, so every change after "gotovo" is visible in the audit log.
 */
export async function saveLabResult(ctx: TenantContext, analysisId: string, raw: unknown) {
  assertPermission(ctx, "lab.write");
  const input = parseInput(labResultSchema, raw);
  await tenantDb(ctx.tenantId).$transaction(async (tx) => {
    const analysis = await requireChangeableAnalysis(tx, analysisId);
    if (analysis.doneAt) throw conflict("Analiza je završena. Vratite je u rad da biste menjali rezultat.");
    await tx.labAnalysis.update({
      where: { id: analysisId },
      data: {
        result: input.result, comment: input.comment, directive: input.directive,
        sampledAt: input.sampledAt ? new Date(`${input.sampledAt}T00:00:00Z`) : null,
      },
    });
    await tx.labIsolate.deleteMany({ where: { analysisId } });
    for (const [index, iso] of input.isolates.entries()) {
      const isolate = await tx.labIsolate.create({
        data: { tenantId: ctx.tenantId, analysisId, organismName: iso.organismName, colonyCount: iso.colonyCount, sortOrder: index },
      });
      if (iso.susceptibilities.length > 0) {
        await tx.labSusceptibilityResult.createMany({
          data: iso.susceptibilities.map((s) => ({ tenantId: ctx.tenantId, isolateId: isolate.id, antibioticName: s.antibioticName, value: s.value })),
        });
      }
    }
    await audit(ctx, {
      action: "lab.result_saved", entityType: "LabProtocol", entityId: analysis.protocolId,
      metadata: { analysisId, result: input.result, isolates: input.isolates.length },
    }, tx);
  });
}

/** "Gotovo": the result is final. When every analysis is done the protocol is completed and can be printed. */
export async function markLabAnalysisDone(ctx: TenantContext, analysisId: string, now = new Date()) {
  assertPermission(ctx, "lab.write");
  await tenantDb(ctx.tenantId).$transaction(async (tx) => {
    const analysis = await requireChangeableAnalysis(tx, analysisId);
    if (analysis.doneAt) throw conflict("Analiza je već završena.");
    if (!analysis.result) throw validationError({ result: "Unesite rezultat pre završetka analize." });
    await tx.labAnalysis.update({ where: { id: analysisId }, data: { doneAt: now, doneById: ctx.userId, resultIssuedAt: now } });
    await refreshProtocolStatus(tx, analysis.protocolId, now);
    await audit(ctx, { action: "lab.analysis_done", entityType: "LabProtocol", entityId: analysis.protocolId, metadata: { analysisId } }, tx);
  });
}

/** Takes a finished analysis back into work so its result can be corrected. */
export async function reopenLabAnalysis(ctx: TenantContext, analysisId: string, now = new Date()) {
  assertPermission(ctx, "lab.write");
  await tenantDb(ctx.tenantId).$transaction(async (tx) => {
    const analysis = await requireChangeableAnalysis(tx, analysisId);
    if (!analysis.doneAt) throw conflict("Analiza nije završena.");
    await tx.labAnalysis.update({ where: { id: analysisId }, data: { doneAt: null, doneById: null, resultIssuedAt: null } });
    await refreshProtocolStatus(tx, analysis.protocolId, now);
    await audit(ctx, { action: "lab.analysis_reopened", entityType: "LabProtocol", entityId: analysis.protocolId, metadata: { analysisId } }, tx);
  });
}
