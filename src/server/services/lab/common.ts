import type { TenantTx } from "../../db/tenant-db";
import { conflict, notFound } from "../../errors";
import { can, type TenantContext } from "../../auth/context";
import { protocolStatusFor } from "@/lib/lab/protocol-status";

/**
 * Amounts and payment state in protocols and reports. On a plan without finance they are not shown: payments cannot
 * be recorded there, so every protocol would look unpaid. Earlier payments stay readable in the patient's record.
 */
export function canSeeLabAmounts(ctx: TenantContext): boolean {
  return can(ctx, "finance.read") && !ctx.lockedModules.has("finance");
}

/** A protocol that may still be changed (exists in this lab and is not cancelled). */
export async function requireOpenProtocol(tx: TenantTx, protocolId: string) {
  const protocol = await tx.labProtocol.findUnique({ where: { id: protocolId } });
  if (!protocol) throw notFound("Protokol nije pronađen.");
  if (protocol.status === "cancelled") throw conflict("Protokol je storniran i ne može se menjati.");
  return protocol;
}

/** An analysis that may still be changed: it and its protocol are not cancelled, and it is not a read-only import. */
export async function requireChangeableAnalysis(tx: TenantTx, analysisId: string) {
  const analysis = await tx.labAnalysis.findUnique({ where: { id: analysisId }, include: { testType: { select: { kind: true } } } });
  if (!analysis) throw notFound("Analiza nije pronađena.");
  await requireOpenProtocol(tx, analysis.protocolId);
  if (analysis.cancelledAt) throw conflict("Analiza je uklonjena iz protokola.");
  if (analysis.testType.kind !== "culture") throw conflict("Ova analiza je arhiva iz starog programa i ne može se menjati.");
  return analysis;
}

/** Recompute open/completed after an analysis changed. Keeps the first completion time while it stays completed. */
export async function refreshProtocolStatus(tx: TenantTx, protocolId: string, now: Date): Promise<void> {
  const [protocol, analyses] = await Promise.all([
    tx.labProtocol.findUniqueOrThrow({ where: { id: protocolId }, select: { status: true, completedAt: true } }),
    tx.labAnalysis.findMany({ where: { protocolId }, select: { doneAt: true, cancelledAt: true } }),
  ]);
  if (protocol.status === "cancelled") return;
  const status = protocolStatusFor(analyses);
  await tx.labProtocol.update({
    where: { id: protocolId },
    data: { status, completedAt: status === "completed" ? (protocol.completedAt ?? now) : null },
  });
}
