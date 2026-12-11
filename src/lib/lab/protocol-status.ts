import type { LabProtocolStatus } from "@prisma/client";

interface AnalysisProgress {
  doneAt: Date | null;
  cancelledAt: Date | null;
}

/**
 * Status of a protocol that is not cancelled: completed when every analysis still in it is done
 * (as Biohem's "approved"), otherwise open. A protocol whose analyses were all removed stays open.
 */
export function protocolStatusFor(analyses: readonly AnalysisProgress[]): Exclude<LabProtocolStatus, "cancelled"> {
  const active = analyses.filter((a) => !a.cancelledAt);
  return active.length > 0 && active.every((a) => a.doneAt) ? "completed" : "open";
}
