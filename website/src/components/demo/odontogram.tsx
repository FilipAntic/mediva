"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { patientById, type DemoData, type ToothState } from "./data";
import { cn } from "@/lib/utils";
import { LOWER_TEETH as LOWER, TOOTH_STYLE as STYLE, ToothSvg, UPPER_TEETH as UPPER } from "@/components/product/tooth";

function Tooth({ n, state, selected, onSelect, label }: { n: number; state: ToothState; selected: boolean; onSelect: () => void; label: string }) {
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} aria-label={label}
      className={cn("group flex flex-col items-center gap-1 rounded-lg p-0.5 transition-transform hover:-translate-y-0.5 sm:p-1", selected && "bg-teal-50 ring-2 ring-teal")}>
      <ToothSvg n={n} state={state} className="h-9 w-7 sm:h-11 sm:w-8" />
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
        <Tooth key={n} n={n} state={stateOf(n)} selected={selected === n} onSelect={() => setSelected(n)}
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
