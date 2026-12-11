import type { LabProtocolStatus, LabResult } from "@prisma/client";
import type { BadgeTone } from "@/components/ui/badge";

export const PROTOCOL_STATUS: Record<LabProtocolStatus, { label: string; tone: BadgeTone }> = {
  open: { label: "U radu", tone: "amber" },
  completed: { label: "Završen", tone: "teal" },
  cancelled: { label: "Storniran", tone: "red" },
};

export const RESULT_LABEL: Record<LabResult, string> = { negative: "Negativan", positive: "Pozitivan" };

export const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`;
