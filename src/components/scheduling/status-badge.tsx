import { Badge, type BadgeTone } from "@/components/ui/badge";
import { t } from "@/i18n";
import type { AppointmentStatusValue } from "@/lib/validation";

export const STATUS_TONE: Record<AppointmentStatusValue, BadgeTone> = {
  scheduled: "blue",
  confirmed: "teal",
  arrived: "violet",
  in_progress: "amber",
  completed: "green",
  cancelled: "neutral",
  no_show: "red",
};

export function StatusBadge({ status }: { status: AppointmentStatusValue }) {
  return <Badge tone={STATUS_TONE[status]}>{t.appointmentStatus[status]}</Badge>;
}
