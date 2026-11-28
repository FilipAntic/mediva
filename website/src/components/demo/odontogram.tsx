"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { patientById, type DemoData, type ToothState } from "./data";
import { cn } from "@/lib/utils";

const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

/** Colour + short code: status is never conveyed by colour alone. */
const STYLE: Record<ToothState, { fill: string; stroke: string; code: string }> = {
  healthy: { fill: "#FFFFFF", stroke: "#C9D8DE", code: "" },
  filling: { fill: "#2A5F7E", stroke: "#2A5F7E", code: "P" },
  caries: { fill: "#FDE2E1", stroke: "#DC2626", code: "K" },
  rootCanal: { fill: "#D7EFEC", stroke: "#1D746A", code: "E" },
  crown: { fill: "#E8D9A8", stroke: "#8A5A00", code: "C" },
  missing: { fill: "#F6F9FA", stroke: "#C9D8DE", code: "×" },
  plannedFilling: { fill: "#FFFFFF", stroke: "#D97706", code: "p" },
  plannedCrown: { fill: "#FFFFFF", stroke: "#D97706", code: "c" },
};

function Tooth({ n, state, selected, molar, onSelect, label }: { n: number; state: ToothState; selected: boolean; molar: boolean; onSelect: () => void; label: string }) {
  const s = STYLE[state];
  const planned = state.startsWith("planned");
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} aria-label={label}
      className={cn("group flex flex-col items-center gap-1 rounded-lg p-0.5 transition-transform hover:-translate-y-0.5 sm:p-1", selected && "bg-teal-50 ring-2 ring-teal")}>
      <svg viewBox="0 0 28 34" className="h-9 w-7 sm:h-11 sm:w-8" aria-hidden>
        <path d={molar ? "M4 6c0-3 3-4 5-4 2 0 3 1 5 1s3-1 5-1c2 0 5 1 5 4 0 6-2 10-3 16-.6 4-1.3 9-3.3 9-2.3 0-2-6-3.7-6S12.3 31 10 31c-2 0-2.7-5-3.3-9C5.7 16 4 12 4 6Z" : "M8 5c0-2 2.6-3 6-3s6 1 6 3c0 6-1.6 10-2.4 16-.6 4.6-1.4 10-3.6 10s-3-5.4-3.6-10C9.6 15 8 11 8 5Z"}
          fill={s.fill} stroke={s.stroke} strokeWidth={planned ? 1.6 : 1.3} strokeDasharray={planned ? "3 2" : undefined} opacity={state === "missing" ? 0.5 : 1} />
        {s.code && <text x="14" y="17" textAnchor="middle" fontSize="9" fontWeight="700" fill={state === "filling" ? "#FFFFFF" : s.stroke}>{s.code}</text>}
      </svg>
      <span className={cn("text-[10px] font-semibold tabular-nums sm:text-[11px]", selected ? "text-navy" : "text-muted")}>{n}</span>
    </button>
  );
}

export function Odontogram({ data, patientId }: { data: DemoData; patientId: string }) {
  const t = useTranslations("demo.odontogram");
  const [selected, setSelected] = useState<number | null>(36);
  const p = patientById(patientId);
  // The demo chart belongs to the main demo patient; other demo patients show a mostly healthy chart.
  const teeth = patientId === "pt1" ? data.teeth : { 16: "filling", 46: "filling" } as Record<number, ToothState>;
  const stateOf = (n: number): ToothState => teeth[n] ?? "healthy";
  const row = (list: number[]) => (
    <div className="grid grid-cols-16 gap-0.5 sm:gap-1">
      {list.map((n) => (
        <Tooth key={n} n={n} state={stateOf(n)} selected={selected === n} molar={[6, 7, 8].includes(n % 10)} onSelect={() => setSelected(n)}
          label={`${t("tooth", { number: n })}: ${t(`states.${stateOf(n)}`)}`} />
      ))}
    </div>
  );
  const sel = selected ? stateOf(selected) : null;
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">{t("title", { patient: `${p.first} ${p.last}` })}</h2>
      <div className="overflow-x-auto rounded-xl border border-line bg-white p-3 sm:p-5">
        <div className="min-w-[30rem] space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{t("upper")}</p>
          {row(UPPER)}
          <div aria-hidden className="my-2 border-t border-dashed border-line-strong" />
          {row(LOWER)}
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{t("lower")}</p>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-[1fr_1.1fr]">
        <section aria-live="polite" className="rounded-xl border border-line bg-white p-4">
          {selected && sel ? (
            <>
              <h3 className="font-display text-lg font-bold">{t("tooth", { number: selected })}</h3>
              <p className="mt-1 text-sm font-semibold text-teal-ink">{t(`states.${sel}`)}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t(`details.${sel}`)}</p>
            </>
          ) : <p className="text-sm text-muted">{t("prompt")}</p>}
        </section>
        <section className="rounded-xl border border-line bg-white p-4">
          <h3 className="text-sm font-bold">{t("legend")}</h3>
          <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            {(Object.keys(STYLE) as ToothState[]).map((k) => (
              <li key={k} className="flex items-center gap-2">
                <span aria-hidden className="flex size-5 items-center justify-center rounded border text-[10px] font-bold" style={{ background: STYLE[k].fill, borderColor: STYLE[k].stroke, borderStyle: k.startsWith("planned") ? "dashed" : "solid", color: k === "filling" ? "#fff" : STYLE[k].stroke }}>{STYLE[k].code}</span>
                {t(`states.${k}`)}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="text-xs text-muted">{t("disclaimer")}</p>
    </div>
  );
}
