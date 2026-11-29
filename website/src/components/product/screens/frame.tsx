import { CalendarDays, ChartColumn, LayoutDashboard, ListChecks, Settings, Users } from "lucide-react";
import { LogoMark } from "@/components/layout/logo";
import { cn } from "@/lib/utils";

/** Window chrome around a product screen. `sidebar` shows the app navigation (active item highlighted). */
export function ScreenFrame({ title, badge, children, sidebar, active, className }: {
  title: string; badge?: string; children: React.ReactNode; sidebar?: boolean; active?: "dashboard" | "calendar" | "patients" | "followup" | "business"; className?: string;
}) {
  const nav = [
    { k: "dashboard", I: LayoutDashboard }, { k: "calendar", I: CalendarDays }, { k: "patients", I: Users },
    { k: "followup", I: ListChecks }, { k: "business", I: ChartColumn },
  ] as const;
  return (
    <div className={cn("overflow-hidden rounded-xl border border-line bg-white shadow-product", className)}>
      <div className="flex items-center gap-2 border-b border-line bg-canvas/80 px-3.5 py-2">
        <span className="size-2 rounded-full bg-line-strong" /><span className="size-2 rounded-full bg-line-strong" /><span className="size-2 rounded-full bg-line-strong" />
        <span className="ml-2 flex items-center gap-1.5 text-[11px] font-semibold text-ink"><LogoMark className="size-4" />{title}</span>
        {badge && <span className="ml-auto rounded-full bg-amber-soft px-2 py-0.5 text-[10px] font-semibold text-amber-ink">{badge}</span>}
      </div>
      <div className="flex">
        {sidebar && (
          <div aria-hidden className="hidden w-11 shrink-0 flex-col items-center gap-3.5 border-r border-line py-3.5 text-muted sm:flex">
            {nav.map(({ k, I }) => <span key={k} className={cn("rounded-md p-1.5", active === k && "bg-clinical text-navy")}><I className="size-4" /></span>)}
            <Settings className="mt-auto size-4" />
          </div>
        )}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
