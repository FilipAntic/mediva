"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BarChart3, CalendarDays, LayoutDashboard, Mic, UserRound } from "lucide-react";
import { ToothIcon } from "@/components/ui/icon";
import { LogoMark } from "@/components/layout/logo";
import { buildDemo, demoDay, isoToday } from "./data";
import { Dashboard } from "./dashboard";
import { Calendar } from "./calendar";
import { PatientProfile } from "./patient";
import { Odontogram } from "./odontogram";
import { VoiceDemo } from "./voice";
import { Insights } from "./insights";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";

export const SECTIONS = ["dashboard", "calendar", "patient", "odontogram", "voice", "insights"] as const;
export type Section = (typeof SECTIONS)[number];
const ICONS = { dashboard: LayoutDashboard, calendar: CalendarDays, patient: UserRound, odontogram: ToothIcon, voice: Mic, insights: BarChart3 };

function initialSection(): Section {
  const h = typeof window !== "undefined" ? window.location.hash.slice(1) : "";
  return (SECTIONS as readonly string[]).includes(h) ? (h as Section) : "dashboard";
}

/** Client-only demo (mounted without SSR, so "today" is the visitor's date and nothing mismatches on hydration). */
export default function DemoApp() {
  const t = useTranslations("demo");
  const data = useMemo(() => buildDemo(demoDay(isoToday())), []);
  const [section, setSection] = useState<Section>(initialSection);
  const [patientId, setPatientId] = useState("pt1");
  // After a visitor has explored a few sections, offer a presentation (contextual, not on first view).
  const [visited, setVisited] = useState<Set<Section>>(() => new Set([initialSection()]));
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // Follow in-page hash links (e.g. a link to #voice while the demo is already open).
  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.slice(1);
      if ((SECTIONS as readonly string[]).includes(h)) setSection(h as Section);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function go(s: Section) {
    setSection(s);
    setVisited((v) => (v.has(s) ? v : new Set(v).add(s)));
    history.replaceState(null, "", `#${s}`);
  }
  function openPatient(id: string) {
    setPatientId(id);
    go("patient");
  }
  function onKey(e: React.KeyboardEvent, i: number) {
    const dir = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!dir && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const next = e.key === "Home" ? 0 : e.key === "End" ? SECTIONS.length - 1 : (i + dir + SECTIONS.length) % SECTIONS.length;
    go(SECTIONS[next]);
    tabs.current[next]?.focus();
  }

  return (
    <div className="overflow-hidden rounded-panel border border-line bg-canvas shadow-product">
      <div className="flex items-center gap-2 border-b border-line bg-white px-4 py-2.5">
        <LogoMark className="size-6" />
        <span className="text-sm font-semibold">{t("clinic")}</span>
        <span className="ml-auto rounded-full bg-amber-soft px-2.5 py-0.5 text-[11px] font-semibold text-amber-ink">{t("hero.badge")}</span>
      </div>
      <div className="flex flex-col md:flex-row">
        <div role="tablist" aria-label={t("nav.label")} aria-orientation="vertical"
          className="flex shrink-0 gap-1 overflow-x-auto border-b border-line bg-white p-2 md:w-52 md:flex-col md:border-b-0 md:border-r">
          {SECTIONS.map((s, i) => {
            const Icon = ICONS[s];
            return (
              <button key={s} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`dtab-${s}`} aria-selected={section === s} aria-controls="demo-panel"
                tabIndex={section === s ? 0 : -1} onClick={() => go(s)} onKeyDown={(e) => onKey(e, i)}
                className={cn("flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors", section === s ? "bg-clinical text-navy" : "text-muted hover:bg-canvas hover:text-ink")}>
                <Icon className="size-4" aria-hidden />{t(`nav.${s}`)}
              </button>
            );
          })}
        </div>
        <div id="demo-panel" role="tabpanel" aria-labelledby={`dtab-${section}`} tabIndex={0} className="min-h-[36rem] min-w-0 flex-1 p-4 focus:outline-none sm:p-6">
          {visited.size >= 3 && (
            <div className="mb-5 flex flex-col items-start justify-between gap-3 rounded-xl bg-navy px-4 py-3 text-white sm:flex-row sm:items-center">
              <p className="text-sm font-semibold">{t("contextCta.title")}</p>
              <Link href="/contact" className={buttonVariants({ variant: "light", size: "sm" })}>{t("contextCta.button")}</Link>
            </div>
          )}
          <div key={section} className="animate-rise">
            {section === "dashboard" && <Dashboard data={data} onOpenPatient={openPatient} />}
            {section === "calendar" && <Calendar data={data} onOpenPatient={openPatient} />}
            {section === "patient" && <PatientProfile data={data} patientId={patientId} onSelect={setPatientId} />}
            {section === "odontogram" && <Odontogram data={data} patientId={patientId} />}
            {section === "voice" && <VoiceDemo />}
            {section === "insights" && <Insights data={data} />}
          </div>
        </div>
      </div>
    </div>
  );
}
