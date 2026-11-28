"use client";

import { useTranslations } from "next-intl";
import { CalendarDays, ListChecks, Users, Wallet } from "lucide-react";
import { PATIENTS, PROVIDERS, addDays, patientById, providerById, type DemoData } from "./data";
import { useDemoFormat } from "./use-format";
import { Panel, StatusPill } from "./ui";

export function Dashboard({ data, onOpenPatient }: { data: DemoData; onOpenPatient: (id: string) => void }) {
  const t = useTranslations("demo");
  const fmt = useDemoFormat();
  const today = data.appointments.filter((a) => a.date === data.today).sort((a, b) => a.time.localeCompare(b.time));
  // Last 7 days ending today, without Sundays (the clinic is closed).
  const week = Array.from({ length: 7 }, (_, i) => addDays(data.today, i - 6)).filter((d) => new Date(`${d}T12:00:00Z`).getUTCDay() !== 0);
  const byDay = week.map((d) => ({ date: d, amount: data.payments.filter((p) => p.date === d).reduce((s, p) => s + p.amount, 0) }));
  const weekTotal = byDay.reduce((s, d) => s + d.amount, 0);
  const max = Math.max(...byDay.map((d) => d.amount), 1);
  const kpis = [
    { icon: CalendarDays, label: t("dashboard.todayAppointments"), value: String(today.length) },
    { icon: Users, label: t("dashboard.totalPatients"), value: String(PATIENTS.length) },
    { icon: ListChecks, label: t("dashboard.pendingFollowups"), value: String(data.followUps.length) },
    { icon: Wallet, label: t("dashboard.collectedWeek"), value: fmt.money(weekTotal) },
  ];
  const name = (id: string) => { const p = patientById(id); return `${p.first} ${p.last}`; };
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">{t("dashboard.title")}</h2>
        <p className="text-sm text-muted first-letter:uppercase">{t("dashboard.subtitle", { date: fmt.date(data.today, "long") })}</p>
      </div>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <li key={k.label} className="rounded-xl border border-line bg-white p-4">
            <k.icon className="size-4 text-teal-ink" aria-hidden />
            <p className="mt-2 text-xs font-medium text-muted">{k.label}</p>
            <p className="mt-0.5 font-display text-xl font-bold tabular-nums">{k.value}</p>
          </li>
        ))}
      </ul>
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Panel title={t("dashboard.dailyOverview")}>
          <ul className="divide-y divide-line">
            {today.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-2.5">
                <span className="w-12 font-semibold tabular-nums text-muted">{a.time}</span>
                <span aria-hidden className="h-8 w-1 rounded-full" style={{ background: providerById(a.providerId).color }} />
                <button type="button" onClick={() => onOpenPatient(a.patientId)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate font-semibold text-ink hover:underline">{name(a.patientId)}</span>
                  <span className="block truncate text-xs text-muted">{t(`procedures.${a.procedure}`)} · {providerById(a.providerId).short}</span>
                </button>
                <StatusPill status={a.status} label={t(`status.${a.status}`)} />
              </li>
            ))}
          </ul>
        </Panel>
        <div className="space-y-4">
          <Panel title={t("dashboard.followupsTitle")}>
            <ul className="space-y-2">
              {data.followUps.map((f) => (
                <li key={f.id} className="flex items-start justify-between gap-3 text-sm">
                  <span>
                    <span className="block font-semibold">{name(f.patientId)}</span>
                    <span className="block text-xs text-muted">{t(`dashboard.followupKinds.${f.kind}`)} · {t("dashboard.due", { date: fmt.date(f.due) })}</span>
                  </span>
                  {f.priority === "high" && <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-inset ring-red-200">!</span>}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title={t("dashboard.recentActivity")}>
            <ul className="space-y-2.5 text-sm">
              {data.activity.map((a) => (
                <li key={a.id} className="flex justify-between gap-3">
                  <span>{t(`dashboard.activity.${a.kind}`, { patient: name(a.patientId) })}</span>
                  <span className="shrink-0 text-xs text-muted">{t("dashboard.minutesAgo", { minutes: a.minutesAgo })}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
      <Panel title={t("dashboard.businessSummary")} action={<span className="font-display text-sm font-bold tabular-nums">{fmt.money(weekTotal)}</span>}>
        <div className="flex h-36 items-stretch gap-3" role="img" aria-label={`${t("dashboard.businessSummary")}: ${byDay.map((d) => `${fmt.date(d.date, "weekday")} ${fmt.money(d.amount)}`).join(", ")}`}>
          {byDay.map((d) => (
            <div key={d.date} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="text-[11px] tabular-nums text-muted">{d.amount ? fmt.money(d.amount) : "—"}</span>
              <div className="flex w-full flex-1 items-end">
                <div className={`w-full rounded-t-md transition-[height] duration-700 ${d.date === data.today ? "bg-teal" : "bg-navy/15"}`} style={{ height: `${(d.amount / max) * 100}%` }} />
              </div>
              <span className={`text-xs ${d.date === data.today ? "font-bold text-ink" : "text-muted"}`}>{fmt.date(d.date, "weekday")}</span>
            </div>
          ))}
        </div>
      </Panel>
      <p className="sr-only">{PROVIDERS.map((p) => p.name).join(", ")}</p>
    </div>
  );
}
