import { useTranslations } from "next-intl";
import type { ModuleStatus } from "@/content/modules";
import { cn } from "@/lib/utils";

/** Status is always written out in text (never conveyed by color alone). */
export function StatusBadge({ status, className, onDark }: { status: ModuleStatus; className?: string; onDark?: boolean }) {
  const t = useTranslations("status");
  const styles = onDark
    ? { available: "bg-teal-300/15 text-teal-300 ring-teal-300/30", in_development: "bg-white/10 text-on-navy ring-white/20", planned: "bg-white/5 text-on-navy-muted ring-white/15" }
    : { available: "bg-teal-50 text-teal-ink ring-teal-100", in_development: "bg-amber-soft text-amber-ink ring-amber-200/60", planned: "bg-canvas text-muted ring-line" };
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset", styles[status], className)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", status === "available" ? "bg-teal" : status === "in_development" ? "bg-amber-500" : "border border-current")} />
      {t(status)}
    </span>
  );
}
