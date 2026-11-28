import { cn } from "@/lib/utils";

export function Panel({ title, action, children, className }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-line bg-white", className)}>
      {title && (
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h3 className="font-display text-sm font-bold text-ink">{title}</h3>
          {action}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

const STATUS_TONE: Record<string, string> = {
  completed: "bg-canvas text-muted ring-line",
  noShow: "bg-red-50 text-red-700 ring-red-200",
  cancelled: "bg-canvas text-muted ring-line line-through",
  arrived: "bg-amber-soft text-amber-ink ring-amber-200",
  inProgress: "bg-teal-50 text-teal-ink ring-teal-100",
  scheduled: "bg-white text-ink ring-line-strong",
  confirmed: "bg-clinical text-navy ring-line-strong",
};

export function StatusPill({ status, label }: { status: string; label: string }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset", STATUS_TONE[status])}>{label}</span>;
}
