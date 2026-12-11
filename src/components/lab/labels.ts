import type { LabProtocolStatus, LabResult } from "@prisma/client";
import type { BadgeTone } from "@/components/ui/badge";

export const PROTOCOL_STATUS: Record<LabProtocolStatus, { label: string; tone: BadgeTone }> = {
  open: { label: "U radu", tone: "amber" },
  completed: { label: "Završen", tone: "teal" },
  cancelled: { label: "Storniran", tone: "red" },
};

export const RESULT_LABEL: Record<LabResult, string> = { negative: "Negativan", positive: "Pozitivan" };

export const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`;

/** Protocol history (audit actions on a protocol) in words. */
export const PROTOCOL_HISTORY_LABEL: Record<string, string> = {
  "lab.protocol_created": "kreirao(la) protokol",
  "lab.protocol_cancelled": "stornirao(la) protokol",
  "lab.protocol_updated": "izmenio(la) podatke protokola",
  "lab.analysis_added": "dodao(la) analizu",
  "lab.analysis_cancelled": "uklonio(la) analizu",
  "lab.result_saved": "uneo(la) rezultat",
  "lab.analysis_done": "završio(la) analizu",
  "lab.analysis_reopened": "vratio(la) analizu u rad",
  "lab.result_emailed": "poslao(la) nalaz e-mailom",
};
