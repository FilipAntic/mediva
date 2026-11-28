"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FileImage, FileText, Lock } from "lucide-react";
import { PATIENTS, PRICES, patientById, providerById, type DemoData, type ProcedureKey } from "./data";
import { useDemoFormat } from "./use-format";
import { Panel, StatusPill } from "./ui";
import { cn } from "@/lib/utils";

const TABS = ["overview", "appointments", "notes", "plan", "documents", "finance"] as const;
type Tab = (typeof TABS)[number];

export function PatientProfile({ data, patientId, onSelect }: { data: DemoData; patientId: string; onSelect: (id: string) => void }) {
  const t = useTranslations("demo");
  const fmt = useDemoFormat();
  const [tab, setTab] = useState<Tab>("overview");
  const p = patientById(patientId);
  const age = Number(data.today.slice(0, 4)) - p.birthYear;
  const appts = data.appointments.filter((a) => a.patientId === p.id).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  const treatments = data.treatments.filter((x) => x.patientId === p.id);
  const payments = data.payments.filter((x) => x.patientId === p.id);
  const charged = treatments.reduce((s, x) => s + x.price, 0);
  const paid = payments.reduce((s, x) => s + x.amount, 0);
  const isMain = p.id === "pt1";
  const notes = isMain
    ? (t.raw("patient.notes") as { daysAgo: number; title: string; body: string }[])
    : treatments.slice(-3).reverse().map((x) => ({ date: x.date, title: t(`procedures.${x.procedure}`), body: providerById(x.providerId).name }));
  const plan = t.raw("patient.plan.items") as { tooth: number; procedure: ProcedureKey; status: "planned" | "inProgress" | "done" }[];
  const docs = t.raw("patient.documents") as { name: string; kind: string }[];
  const ledger = [
    ...treatments.map((x) => ({ id: x.id, date: x.date, text: t(`procedures.${x.procedure}`) + (x.tooth ? ` · ${x.tooth}` : ""), debit: x.price, credit: 0 })),
    ...payments.map((x) => ({ id: x.id, date: x.date, text: t("patient.finance.payment", { method: t(`patient.finance.methods.${x.method}`) }), debit: 0, credit: x.amount })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
  const list = (items: string[]) => (items.length ? items.map((k) => t(`medical.${k}` as never)).join(", ") : t("patient.none"));
  const addDaysIso = (n: number) => { const d = new Date(`${data.today}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{p.first} {p.last}</h2>
          <p className="text-sm text-muted">{t("patient.record", { number: p.recordNo })} · {t("patient.age", { age })} · {p.city}</p>
        </div>
        <label className="text-sm">
          <span className="mr-2 text-muted">{t("patient.select")}</span>
          <select value={p.id} onChange={(e) => { onSelect(e.target.value); setTab("overview"); }} className="h-9 rounded-full border border-line bg-white px-3 text-sm">
            {PATIENTS.map((x) => <option key={x.id} value={x.id}>{x.last} {x.first} ({x.recordNo})</option>)}
          </select>
        </label>
      </div>
      {p.allergies.length > 0 && <p className="inline-flex rounded-lg bg-red-50 px-3 py-1.5 text-sm font-semibold text-red-700 ring-1 ring-inset ring-red-200">{t("patient.allergies")}: {list(p.allergies)}</p>}

      <div role="tablist" aria-label={`${p.first} ${p.last}`} className="flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((k) => (
          <button key={k} type="button" role="tab" id={`ptab-${k}`} aria-selected={tab === k} aria-controls={`ppanel-${k}`} onClick={() => setTab(k)}
            className={cn("-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold", tab === k ? "border-teal text-navy" : "border-transparent text-muted hover:text-ink")}>
            {t(`patient.tabs.${k}`)}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`ppanel-${tab}`} aria-labelledby={`ptab-${tab}`}>
        {tab === "overview" && (
          <div className="grid gap-4 md:grid-cols-2">
            <Panel title={t("patient.tabs.overview")}>
              <dl className="grid grid-cols-[8.5rem_1fr] gap-y-2 text-sm">
                <dt className="text-muted">{t("patient.phone")}</dt><dd>{p.phone}</dd>
                <dt className="text-muted">{t("patient.city")}</dt><dd>{p.city}</dd>
                <dt className="text-muted">{t("patient.allergies")}</dt><dd>{list(p.allergies)}</dd>
                <dt className="text-muted">{t("patient.conditions")}</dt><dd>{list(p.conditions)}</dd>
                <dt className="text-muted">{t("patient.medications")}</dt><dd>{list(p.medications)}</dd>
              </dl>
            </Panel>
            <Panel title={t("patient.consents")}>
              <dl className="grid grid-cols-[10rem_1fr] gap-y-2 text-sm">
                <dt className="text-muted">{t("patient.sms")}</dt><dd>{p.consentSms ? t("patient.yes") : t("patient.no")}</dd>
                <dt className="text-muted">{t("patient.email")}</dt><dd>{p.consentEmail ? t("patient.yes") : t("patient.no")}</dd>
              </dl>
            </Panel>
          </div>
        )}
        {tab === "appointments" && (
          <Panel>
            {appts.length === 0 ? <p className="text-sm text-muted">{t("patient.noAppointments")}</p> : (
              <ul className="divide-y divide-line">
                {appts.slice(0, 10).map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span><span className="font-semibold tabular-nums">{fmt.date(a.date)} · {a.time}</span><span className="block text-xs text-muted">{t(`procedures.${a.procedure}`)} · {providerById(a.providerId).short}</span></span>
                    <StatusPill status={a.status} label={t(`status.${a.status}`)} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
        {tab === "notes" && (
          <div className="space-y-3">
            {notes.length === 0 && <p className="text-sm text-muted">{t("patient.noNotes")}</p>}
            {notes.map((n, i) => (
              <article key={i} className="rounded-xl border border-line bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display font-bold">{n.title}</h3>
                  <span className="flex items-center gap-1 text-xs font-semibold text-teal-ink"><Lock className="size-3" aria-hidden />{t("patient.signed")}</span>
                </div>
                <p className="text-xs text-muted">{fmt.date("daysAgo" in n ? addDaysIso(n.daysAgo) : n.date)}</p>
                <p className="mt-2 text-sm leading-relaxed">{n.body}</p>
              </article>
            ))}
          </div>
        )}
        {tab === "plan" && (isMain ? (
          <Panel title={t("patient.plan.title")}>
            <ul className="divide-y divide-line">
              {plan.map((it) => (
                <li key={`${it.tooth}${it.procedure}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span><span className="font-semibold">{it.tooth} · {t(`procedures.${it.procedure}`)}</span><span className="block text-xs text-muted">{fmt.money(PRICES[it.procedure])}</span></span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset", it.status === "done" ? "bg-canvas text-muted ring-line" : it.status === "inProgress" ? "bg-teal-50 text-teal-ink ring-teal-100" : "bg-amber-soft text-amber-ink ring-amber-200")}>{t(`patient.plan.statuses.${it.status}`)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex justify-between border-t border-line pt-3 text-sm"><span className="text-muted">{t("patient.plan.total")}</span><span className="font-bold tabular-nums">{fmt.money(plan.filter((i) => i.status !== "done").reduce((s, i) => s + PRICES[i.procedure], 0))}</span></p>
          </Panel>
        ) : <p className="text-sm text-muted">{t("patient.noPlan")}</p>)}
        {tab === "documents" && (
          <Panel>
            {isMain ? (
              <ul className="divide-y divide-line">
                {docs.map((d) => (
                  <li key={d.name} className="flex items-center gap-3 py-2.5 text-sm">
                    {d.kind.toLowerCase().includes("rtg") || d.kind.toLowerCase().includes("ray") ? <FileImage className="size-4 text-teal-ink" aria-hidden /> : <FileText className="size-4 text-teal-ink" aria-hidden />}
                    <span><span className="font-semibold">{d.name}</span><span className="block text-xs text-muted">{d.kind}</span></span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">{t("patient.noDocuments")}</p>}
            <p className="mt-3 text-xs text-muted">{t("patient.docNote")}</p>
          </Panel>
        )}
        {tab === "finance" && (
          <div className="space-y-4">
            <ul className="grid grid-cols-3 gap-3">
              {[[t("patient.finance.charged"), charged], [t("patient.finance.paid"), paid], [t("patient.finance.balance"), charged - paid]].map(([l, v]) => (
                <li key={String(l)} className="rounded-xl border border-line bg-white p-3"><p className="text-xs text-muted">{l}</p><p className={cn("font-display text-lg font-bold tabular-nums", l === t("patient.finance.balance") && Number(v) > 0 && "text-red-700")}>{fmt.money(Number(v))}</p></li>
              ))}
            </ul>
            <Panel>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted"><tr><th className="pb-2 font-medium">{t("patient.finance.date")}</th><th className="pb-2 font-medium">{t("patient.finance.item")}</th><th className="pb-2 text-right font-medium">{t("patient.finance.amount")}</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {ledger.map((r) => (
                    <tr key={r.id}><td className="py-2 tabular-nums">{fmt.date(r.date)}</td><td className="py-2">{r.text}</td><td className={cn("py-2 text-right tabular-nums", r.credit && "text-teal-ink")}>{r.debit ? fmt.money(r.debit) : `− ${fmt.money(r.credit)}`}</td></tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          </div>
        )}
      </div>
    </div>
  );
}
