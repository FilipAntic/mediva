import { getTranslations } from "next-intl/server";
import { CalendarDays, ChartColumn, LayoutDashboard, ListChecks, Mic, Settings, Users } from "lucide-react";
import { ToothIcon } from "@/components/ui/icon";
import { LogoMark } from "@/components/layout/logo";
import { MiniOdontogram } from "./mini-odontogram";
import { Waveform } from "./waveform";

const SLOT_COLORS = ["border-l-teal", "border-l-navy-600", "border-l-amber-400", "border-l-sky-400"];
const BARS = [52, 68, 45, 80, 62];

/**
 * Hero visual: one MEDORA window (calendar · patient · AI dictation · insights) — panels of the same product.
 * Server-rendered HTML/SVG (no image download, crisp, no layout shift). Exposed to assistive tech as one image.
 */
export async function ProductShowcase() {
  const t = await getTranslations("showcase");
  const slots = t.raw("slots") as { time: string; name: string; type: string }[];
  const days = t.raw("days") as string[];
  const label = (await getTranslations("home.hero"))("visualLabel");
  return (
    <div role="img" aria-label={label} className="relative">
      <div aria-hidden className="absolute -inset-x-10 -inset-y-8 -z-10 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_75%)]" />
      <div aria-hidden className="absolute -right-16 -top-16 -z-10 size-72 rounded-full bg-teal/15 blur-3xl" />

      {/* App window */}
      <div className="overflow-hidden rounded-panel border border-line bg-white shadow-product">
        <div className="flex items-center gap-2 border-b border-line bg-canvas/80 px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-line-strong" /><span className="size-2.5 rounded-full bg-line-strong" /><span className="size-2.5 rounded-full bg-line-strong" />
          <span className="ml-3 flex items-center gap-1.5 text-[11px] font-medium text-muted"><LogoMark className="size-4" />{t("clinic")}</span>
          <span className="ml-auto rounded-full bg-amber-soft px-2 py-0.5 text-[10px] font-semibold text-amber-ink">{t("fictional")}</span>
        </div>
        <div className="flex">
          <div className="hidden w-12 shrink-0 flex-col items-center gap-4 border-r border-line py-4 text-muted sm:flex">
            <LayoutDashboard className="size-4" /><CalendarDays className="size-4 text-navy" /><Users className="size-4" /><ListChecks className="size-4" /><ChartColumn className="size-4" /><Settings className="mt-auto size-4" />
          </div>
          <div className="grid flex-1 gap-3 p-3 sm:grid-cols-[1.05fr_1fr] sm:p-4">
            {/* Today */}
            <div className="rounded-xl border border-line p-3">
              <div className="mb-2.5 flex items-baseline justify-between">
                <p className="text-xs font-bold text-ink">{t("today")}</p>
                <p className="text-[10px] text-muted">{t("appointments")}</p>
              </div>
              <ul className="space-y-1.5">
                {slots.map((s, i) => (
                  <li key={s.time} className={`flex items-center gap-2.5 rounded-lg border border-line border-l-[3px] ${SLOT_COLORS[i]} bg-white px-2.5 py-1.5 ${i === 0 ? "bg-teal-50/60" : ""}`}>
                    <span className="w-9 text-[10px] font-semibold tabular-nums text-muted">{s.time}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] font-semibold text-ink">{s.name}</span>
                      <span className="block truncate text-[10px] text-muted">{s.type}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2.5 flex items-center gap-1.5 text-[10px] font-medium text-teal-ink"><ListChecks className="size-3" />{t("followups")}</p>
            </div>
            {/* Patient */}
            <div className="rounded-xl border border-line p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{t("patient")}</p>
              <p className="mt-1 text-sm font-bold text-ink">{t("patientName")}</p>
              <p className="text-[10px] text-muted">{t("patientMeta")}</p>
              <p className="mt-2 inline-flex rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">{t("allergy")}</p>
              <MiniOdontogram className="mt-3" marks={{ 36: "active", 16: "treated", 46: "treated", 24: "planned" }} />
              <div className="mt-3 flex items-center justify-between text-[10px]">
                <span className="flex items-center gap-1 font-semibold text-ink"><ToothIcon size={12} />{t("plan")}</span>
                <span className="text-muted">{t("planProgress")}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-clinical"><div className="h-1.5 w-2/3 rounded-full bg-teal" /></div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating panels (same product, overlapping the window edge) */}
      <div className="absolute -bottom-24 -left-4 w-[15.5rem] animate-float rounded-xl border border-line bg-white p-3 shadow-lift sm:-left-10">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-ink"><span className="flex size-5 items-center justify-center rounded-full bg-navy text-white"><Mic className="size-3" /></span>{t("voice")}</p>
          <span className="flex items-center gap-1 text-[10px] font-medium text-red-600"><span className="size-1.5 animate-pulse rounded-full bg-red-500" />{t("listening")}</span>
        </div>
        <Waveform className="mt-2" bars={30} />
        <p className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-muted">{t("extracted")}</p>
        <div className="mt-1 flex flex-wrap gap-1">
          {[t("tooth"), t("endo"), t("control")].map((c) => <span key={c} className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-ink ring-1 ring-teal-100">{c}</span>)}
        </div>
      </div>
      <div className="absolute -right-3 -top-20 w-48 animate-float rounded-xl border border-line bg-white p-3 shadow-lift [animation-delay:-3s] sm:-right-8">
        <p className="text-[11px] font-bold text-ink">{t("insights")}</p>
        <div className="mt-2 flex h-16 gap-1.5">
          {BARS.map((h, i) => (
            <div key={i} className="flex h-full flex-1 flex-col items-center gap-1">
              <div className="flex w-full flex-1 items-end"><div className={`w-full rounded-t ${i === 3 ? "bg-teal" : "bg-navy/15"}`} style={{ height: `${h}%` }} /></div>
              <span className="text-[9px] leading-none text-muted">{days[i]}</span>
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-[10px] font-semibold text-teal-ink">{t("insightsDelta")}</p>
      </div>
    </div>
  );
}
