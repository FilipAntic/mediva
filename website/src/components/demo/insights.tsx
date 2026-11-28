"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Calculator } from "lucide-react";
import { addDays, patientById, startOfWeek, type DemoData, type ProcedureKey } from "./data";
import { useDemoFormat } from "./use-format";
import { cn } from "@/lib/utils";

type Q = "revenue" | "treatments" | "week" | "followups";

/** Deterministic answers computed from the demo dataset (no language model, no invented numbers). */
export function Insights({ data }: { data: DemoData }) {
  const t = useTranslations("demo");
  const fmt = useDemoFormat();
  const [q, setQ] = useState<Q>("revenue");
  const month = data.today.slice(0, 7);
  const monthPayments = data.payments.filter((p) => p.date.startsWith(month) && p.date <= data.today);
  const last30 = data.treatments.filter((x) => x.date > addDays(data.today, -30) && x.date <= data.today);
  const counts = new Map<ProcedureKey, number>();
  for (const x of last30) counts.set(x.procedure, (counts.get(x.procedure) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const ws = startOfWeek(data.today);
  const week = data.appointments.filter((a) => a.date >= ws && a.date <= addDays(ws, 6) && a.status !== "cancelled");
  const remaining = week.filter((a) => a.date > data.today || (a.date === data.today && ["scheduled", "confirmed", "arrived"].includes(a.status)));
  const maxTop = Math.max(...top.map(([, c]) => c), 1);

  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm leading-relaxed text-muted">{t("insights.intro")}</p>
      <div className="flex flex-wrap gap-2">
        {(["revenue", "treatments", "week", "followups"] as Q[]).map((k) => (
          <button key={k} type="button" aria-pressed={q === k} onClick={() => setQ(k)}
            className={cn("rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-inset transition", q === k ? "bg-navy text-white ring-navy" : "bg-white text-ink ring-line hover:ring-navy/30")}>
            {t(`insights.questions.${k}`)}
          </button>
        ))}
      </div>
      <section aria-live="polite" className="rounded-xl border border-line bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-bold">{t(`insights.questions.${q}`)}</h3>
          <span className="rounded-full bg-amber-soft px-2.5 py-0.5 text-xs font-semibold text-amber-ink">{t("insights.label")}</span>
        </div>
        <div className="mt-4 text-[0.9375rem] leading-relaxed">
          {q === "revenue" && <p>{t("insights.answers.revenue", { amount: fmt.money(monthPayments.reduce((s, p) => s + p.amount, 0)), count: monthPayments.length })}</p>}
          {q === "treatments" && (
            <>
              <p>{t("insights.answers.treatments")}</p>
              <ul className="mt-3 space-y-2">
                {top.map(([k, c]) => (
                  <li key={k}>
                    <div className="flex justify-between text-sm"><span>{t(`procedures.${k}`)}</span><span className="tabular-nums text-muted">{t("insights.times", { count: c })}</span></div>
                    <div className="mt-1 h-1.5 rounded-full bg-clinical"><div className="h-1.5 rounded-full bg-teal" style={{ width: `${(c / maxTop) * 100}%` }} /></div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {q === "week" && <p>{t("insights.answers.week", { count: week.length, remaining: remaining.length })}</p>}
          {q === "followups" && (
            <>
              <p>{t("insights.answers.followups", { count: data.followUps.length })}</p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                {data.followUps.map((f) => { const p = patientById(f.patientId); return <li key={f.id}>{p.first} {p.last} — {t(`dashboard.followupKinds.${f.kind}`)}</li>; })}
              </ul>
            </>
          )}
        </div>
        <p className="mt-5 flex items-center gap-2 border-t border-line pt-3 text-xs text-muted"><Calculator className="size-3.5" aria-hidden />{t("insights.computed")} · {t("insights.planned")}</p>
      </section>
    </div>
  );
}
