import { getLocale, getTranslations } from "next-intl/server";
import { AlertTriangle, CalendarCheck, Lock, Phone, Search } from "lucide-react";
import { CHAIRS, PRICES, PROVIDERS, addDays, patientById, type ProcedureKey, type ToothState } from "@/components/demo/data";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { LOWER_TEETH, ToothSvg, UPPER_TEETH } from "../tooth";
import { SCREEN_DATA as D, SCREEN_DAY } from "./data";

const START = 8 * 60;
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const STATUS_TONE: Record<string, string> = {
  completed: "bg-canvas text-muted", inProgress: "bg-teal-50 text-teal-ink", arrived: "bg-amber-soft text-amber-ink", scheduled: "bg-white text-ink ring-1 ring-line", confirmed: "bg-clinical text-navy", noShow: "bg-red-50 text-red-700", cancelled: "bg-canvas text-muted",
};

/** Daily calendar: appointments by dentist (columns) with chair and arrival status. */
export async function CalendarScreen({ hours = 7, compact }: { hours?: number; compact?: boolean }) {
  const t = await getTranslations("screens.calendar");
  const td = await getTranslations("demo");
  const PX = compact ? 0.9 : 1.05;
  const day = D.appointments.filter((a) => a.date === SCREEN_DAY && toMin(a.time) < START + hours * 60);
  return (
    <div className="p-3.5">
      <div className="mb-3 flex items-center gap-2">
        <p className="text-sm font-bold text-ink">{t("today")}</p>
        <span className="text-[11px] text-muted">{t("count", { count: D.appointments.filter((a) => a.date === SCREEN_DAY).length })}</span>
        <span className="ml-auto flex rounded-full border border-line p-0.5 text-[10px] font-semibold">
          <span className="rounded-full bg-navy px-2 py-0.5 text-white">{t("day")}</span><span className="px-2 py-0.5 text-muted">{t("week")}</span>
        </span>
      </div>
      <div className="grid grid-cols-[2.4rem_1fr_1fr] rounded-lg border border-line">
        <div className="border-b border-line" />
        {PROVIDERS.map((p) => (
          <div key={p.id} className="flex items-center gap-1.5 truncate border-b border-l border-line px-2 py-1.5 text-[11px] font-semibold text-ink">
            <span className="size-2 shrink-0 rounded-full" style={{ background: p.color }} />{p.name}
          </div>
        ))}
        <div className="relative" style={{ height: hours * 60 * PX }}>
          {Array.from({ length: hours }, (_, i) => <span key={i} className="absolute right-1.5 -translate-y-1.5 text-[9px] tabular-nums text-muted" style={{ top: i * 60 * PX }}>{String(8 + i).padStart(2, "0")}:00</span>)}
        </div>
        {PROVIDERS.map((p) => (
          <div key={p.id} className="relative border-l border-line" style={{ height: hours * 60 * PX }}>
            {Array.from({ length: hours }, (_, i) => <div key={i} className="absolute inset-x-0 border-t border-line/60" style={{ top: i * 60 * PX }} />)}
            {day.filter((a) => a.providerId === p.id).map((a) => {
              const pt = patientById(a.patientId);
              return (
                <div key={a.id} className="absolute inset-x-1 overflow-hidden rounded-md border-l-[3px] bg-clinical/80 px-1.5 py-1" style={{ top: (toMin(a.time) - START) * PX + 1, height: Math.max(a.duration * PX - 2, 20), borderLeftColor: p.color }}>
                  <div className="flex items-start justify-between gap-1">
                    <span className="truncate text-[10px] font-bold text-ink">{a.time} {pt.first} {pt.last}</span>
                    {a.duration >= 30 && <span className={cn("shrink-0 rounded-full px-1.5 text-[9px] font-semibold", STATUS_TONE[a.status])}>{td(`status.${a.status}`)}</span>}
                  </div>
                  {a.duration >= 30 && <span className="block truncate text-[9px] text-muted">{td(`procedures.${a.procedure}`)} · {CHAIRS[a.chair]}</span>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Patient record overview: allergy warning, contact, next appointment, balance and open plan items. */
export async function PatientScreen() {
  const t = await getTranslations("screens.patient");
  const td = await getTranslations("demo");
  const locale = await getLocale();
  const p = patientById("pt1");
  const charged = D.treatments.filter((x) => x.patientId === p.id).reduce((s, x) => s + x.price, 0);
  const paid = D.payments.filter((x) => x.patientId === p.id).reduce((s, x) => s + x.amount, 0);
  const tabs = t.raw("tabs") as string[];
  const openPlan = [PRICES.crown, PRICES.filling, PRICES.rootCanal];
  return (
    <div className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-display text-lg font-bold text-ink">{p.first} {p.last}</p>
          <p className="text-[11px] text-muted">{t("record", { number: p.recordNo })} · {t("age", { age: 34 })} · {p.city}</p>
        </div>
        <span className="flex items-center gap-1 rounded-md bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 ring-1 ring-inset ring-red-200"><AlertTriangle className="size-3" aria-hidden />{t("allergy")}</span>
      </div>
      <div className="mt-3 flex gap-3 overflow-hidden border-b border-line text-[11px] font-semibold">
        {tabs.map((x, i) => <span key={x} className={cn("-mb-px shrink-0 border-b-2 pb-1.5", i === 0 ? "border-teal text-navy" : "border-transparent text-muted")}>{x}</span>)}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <dl className="space-y-1.5 text-[11px]">
          {(["phone", "medication", "consents"] as const).map((k) => (
            <div key={k} className="grid grid-cols-[5.5rem_1fr] gap-2"><dt className="text-muted">{t(`${k}.label`)}</dt><dd className="text-ink">{k === "phone" ? p.phone : t(`${k}.value`)}</dd></div>
          ))}
        </dl>
        <div className="space-y-2">
          <div className="rounded-lg border border-line p-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{t("next.label")}</p>
            <p className="mt-0.5 text-[12px] font-semibold text-ink">{t("next.value", { procedure: td("procedures.control") })}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-line p-2.5"><p className="text-[10px] text-muted">{t("balance")}</p><p className="text-[12px] font-bold tabular-nums text-ink">{formatMoney(locale, Math.max(charged - paid, 0))}</p></div>
            <div className="rounded-lg border border-line p-2.5"><p className="text-[10px] text-muted">{t("openPlan")}</p><p className="text-[12px] font-bold tabular-nums text-ink">{formatMoney(locale, openPlan.reduce((s, v) => s + v, 0))}</p></div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Full FDI odontogram with one selected tooth and its findings. */
export async function OdontogramScreen({ withDetail = true }: { withDetail?: boolean }) {
  const t = await getTranslations("demo.odontogram");
  const s = (n: number): ToothState => D.teeth[n] ?? "healthy";
  const row = (list: number[]) => (
    <div className="grid grid-cols-16 gap-0.5">
      {list.map((n) => (
        <div key={n} className={cn("flex flex-col items-center rounded-md py-0.5", n === 36 && "bg-teal-50 ring-2 ring-teal")}>
          <ToothSvg n={n} state={s(n)} className="h-7 w-5 sm:h-8 sm:w-6" />
          <span className={cn("text-[8px] font-semibold tabular-nums", n === 36 ? "text-navy" : "text-muted")}>{n}</span>
        </div>
      ))}
    </div>
  );
  return (
    <div className="p-3.5">
      <div className="space-y-1">{row(UPPER_TEETH)}<div className="border-t border-dashed border-line-strong" />{row(LOWER_TEETH)}</div>
      {withDetail && (
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1.2fr]">
          <div className="rounded-lg border border-line p-2.5">
            <p className="text-[12px] font-bold text-ink">{t("tooth", { number: 36 })}</p>
            <p className="text-[11px] font-semibold text-teal-ink">{t("states.rootCanal")}</p>
            <p className="mt-1 text-[10px] leading-snug text-muted">{t("details.rootCanal")}</p>
          </div>
          <ul className="grid grid-cols-2 gap-x-2 gap-y-1 rounded-lg border border-line p-2.5 text-[10px]">
            {(["filling", "caries", "rootCanal", "crown", "plannedFilling", "plannedCrown"] as ToothState[]).map((k) => (
              <li key={k} className="flex items-center gap-1.5"><ToothSvg n={11} state={k} className="h-4 w-3" />{t(`states.${k}`)}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Treatment plan with items, statuses, progress and the value of open items. */
export async function PlanScreen() {
  const t = await getTranslations("screens.plan");
  const td = await getTranslations("demo");
  const locale = await getLocale();
  const items = td.raw("patient.plan.items") as { tooth: number; procedure: ProcedureKey; status: "planned" | "inProgress" | "done" }[];
  const done = items.filter((i) => i.status === "done").length;
  const tone = { done: "bg-canvas text-muted", inProgress: "bg-teal-50 text-teal-ink", planned: "bg-amber-soft text-amber-ink" };
  return (
    <div className="p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-ink">{td("patient.plan.title")}</p>
        <span className="text-[11px] text-muted">{t("progress", { done, total: items.length })}</span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-clinical"><div className="h-1.5 rounded-full bg-teal" style={{ width: `${(done / items.length) * 100}%` }} /></div>
      <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
        {items.map((it) => (
          <li key={`${it.tooth}${it.procedure}`} className="flex items-center gap-3 px-3 py-2">
            <span className="flex size-7 items-center justify-center rounded-md bg-clinical text-[11px] font-bold tabular-nums text-navy">{it.tooth}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-[12px] font-semibold text-ink">{td(`procedures.${it.procedure}`)}</span><span className="block text-[10px] tabular-nums text-muted">{formatMoney(locale, PRICES[it.procedure])}</span></span>
            <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", tone[it.status])}>{td(`patient.plan.statuses.${it.status}`)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2.5 flex justify-between text-[11px]"><span className="text-muted">{td("patient.plan.total")}</span><span className="font-bold tabular-nums text-ink">{formatMoney(locale, items.filter((i) => i.status !== "done").reduce((s, i) => s + PRICES[i.procedure], 0))}</span></p>
    </div>
  );
}

/** Follow-up inbox: tasks with reason, priority, due date and assignee, plus a contact history excerpt. */
export async function FollowupScreen({ withHistory = true }: { withHistory?: boolean }) {
  const t = await getTranslations("screens.followup");
  const td = await getTranslations("demo");
  const tabs = t.raw("tabs") as string[];
  const assignees: Record<string, string | null> = { f1: "Ana", f2: null, f3: "Ana", f4: null, f5: "Milica" };
  const due: Record<string, string> = { f1: t("due.yesterday"), f2: t("due.inDays", { days: 5 }), f3: t("due.today"), f4: t("due.overdue"), f5: t("due.today") };
  return (
    <div className="p-3.5">
      <div className="mb-2.5 flex gap-1.5 text-[10px] font-semibold">
        {tabs.map((x, i) => <span key={x} className={cn("rounded-full px-2.5 py-1", i === 0 ? "bg-navy text-white" : "bg-canvas text-muted")}>{x}</span>)}
      </div>
      <ul className="divide-y divide-line rounded-lg border border-line">
        {D.followUps.map((f) => {
          const p = patientById(f.patientId);
          return (
            <li key={f.id} className="flex items-center gap-2.5 px-3 py-2">
              <span className={cn("w-14 shrink-0 rounded-full px-1.5 py-0.5 text-center text-[9px] font-bold", f.priority === "high" ? "bg-red-50 text-red-700" : f.priority === "low" ? "bg-canvas text-muted" : "bg-clinical text-navy")}>{t(`priority.${f.priority}`)}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-[12px] font-semibold text-ink">{p.first} {p.last}</span><span className="block truncate text-[10px] text-muted">{td(`dashboard.followupKinds.${f.kind}`)}</span></span>
              <span className={cn("hidden text-[10px] tabular-nums sm:block", f.id === "f4" || f.id === "f1" ? "font-semibold text-red-700" : "text-muted")}>{due[f.id]}</span>
              <span className="w-16 shrink-0 truncate text-right text-[10px] text-muted">{assignees[f.id] ?? t("unassigned")}</span>
            </li>
          );
        })}
      </ul>
      {withHistory && (
        <div className="mt-2.5 rounded-lg border border-line p-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{t("historyTitle", { patient: `${patientById("pt4").first} ${patientById("pt4").last}` })}</p>
          <ul className="mt-1.5 space-y-1 text-[11px]">
            {(t.raw("history") as string[]).map((h) => <li key={h} className="flex items-center gap-1.5 text-ink"><Phone className="size-3 text-teal-ink" aria-hidden />{h}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Business overview: collections, services, expenses, receivables and daily collections. */
export async function FinanceScreen() {
  const t = await getTranslations("screens.finance");
  const locale = await getLocale();
  const days = Array.from({ length: 7 }, (_, i) => addDays(SCREEN_DAY, i - 6)).filter((d) => new Date(`${d}T12:00:00Z`).getUTCDay() !== 0);
  const byDay = days.map((d) => D.payments.filter((p) => p.date === d).reduce((s, p) => s + p.amount, 0));
  const max = Math.max(...byDay, 1);
  const monthPays = D.payments.filter((p) => p.date.slice(0, 7) === SCREEN_DAY.slice(0, 7) || p.date > addDays(SCREEN_DAY, -30));
  const collected = monthPays.reduce((s, p) => s + p.amount, 0);
  const invoiced = D.treatments.filter((x) => x.date > addDays(SCREEN_DAY, -30)).reduce((s, x) => s + x.price, 0);
  const expenses = 142500;
  const receivable = Math.max(invoiced - collected, 0) + 38000;
  const weekdays = t.raw("weekdays") as string[];
  const kpi = [[t("collected"), collected], [t("invoiced"), invoiced], [t("expenses"), expenses], [t("receivable"), receivable]] as const;
  return (
    <div className="p-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <p className="text-sm font-bold text-ink">{t("title")}</p>
        <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold text-muted">{t("period")}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {kpi.map(([l, v]) => <div key={l} className="rounded-lg border border-line p-2"><p className="text-[9px] font-medium text-muted">{l}</p><p className="text-[12px] font-bold tabular-nums text-ink">{formatMoney(locale, v)}</p></div>)}
      </div>
      <div className="mt-2.5 rounded-lg border border-line p-2.5">
        <p className="text-[10px] font-semibold text-muted">{t("byDay")}</p>
        <div className="mt-2 flex h-20 gap-2">
          {byDay.map((v, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex w-full flex-1 items-end"><div className={cn("w-full rounded-t", i === byDay.length - 1 ? "bg-teal" : "bg-navy/15")} style={{ height: `${(v / max) * 100}%` }} /></div>
              <span className="text-[9px] text-muted">{weekdays[new Date(`${days[i]}T12:00:00Z`).getUTCDay()]}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-2 text-[9px] text-muted">{t("note")}</p>
    </div>
  );
}

/** Small search UI used in the hero and feature cards. */
export async function SearchScreen() {
  const t = await getTranslations("screens.search");
  const results = ["pt1", "pt10", "pt4"].map(patientById);
  return (
    <div className="p-3">
      <div className="flex items-center gap-2 rounded-lg border border-line-strong px-2.5 py-1.5 text-[11px] text-ink"><Search className="size-3.5 text-muted" aria-hidden />{t("query")}</div>
      <ul className="mt-2 space-y-1">
        {results.map((p) => <li key={p.id} className="flex justify-between rounded-md bg-canvas px-2.5 py-1.5 text-[11px]"><span className="font-semibold text-ink">{p.last} {p.first}</span><span className="tabular-nums text-muted">{p.recordNo}</span></li>)}
      </ul>
    </div>
  );
}

/** Signed clinical note with version marker. */
export async function NoteScreen() {
  const t = await getTranslations("screens.note");
  return (
    <div className="p-3.5">
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-bold text-ink">{t("title")}</p>
        <span className="flex items-center gap-1 text-[10px] font-semibold text-teal-ink"><Lock className="size-3" aria-hidden />{t("signed")}</span>
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-ink">{t("body")}</p>
      <p className="mt-2 text-[10px] text-muted">{t("meta")}</p>
    </div>
  );
}

/** AI dictation draft: quote, structured fields with their source in the dictation, awaiting the dentist. */
export async function VoiceScreen({ compact }: { compact?: boolean }) {
  const t = await getTranslations("screens.voice");
  const fields = (["tooth", "procedure", "medication", "followUp"] as const).slice(0, compact ? 2 : 4);
  return (
    <div className="space-y-2.5 p-3.5">
      <div className="rounded-lg bg-navy p-3 text-white">
        <p className="text-[9px] font-semibold uppercase tracking-wider text-teal-300">{t("quoteLabel")}</p>
        <p lang="sr-Latn" className="mt-1 text-[12px] font-semibold leading-snug">„{t("quote")}“</p>
      </div>
      <div className="rounded-lg border border-line p-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[12px] font-bold text-ink">{t("draft")}</p>
          <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[9px] font-semibold text-amber-ink">{t("status")}</span>
        </div>
        <dl className="mt-1.5 divide-y divide-line">
          {fields.map((f) => (
            <div key={f} className="grid grid-cols-[4.5rem_1fr] gap-2 py-1.5 text-[11px]">
              <dt className="text-muted">{t(`fields.${f}`)}</dt>
              <dd><span className="font-semibold text-ink">{t(`values.${f}`)}</span><span className="block text-[9px] text-muted">{t("source")}: <q lang="sr-Latn" className="italic">{t(`sources.${f}`)}</q></span></dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

/** Roles and permissions (owner configures who sees what). */
export async function RolesScreen() {
  const t = await getTranslations("screens.roles");
  const rows = t.raw("rows") as { role: string; people: string; perms: boolean[] }[];
  const cols = t.raw("cols") as string[];
  return (
    <div className="p-3.5">
      <p className="text-sm font-bold text-ink">{t("title")}</p>
      <table className="mt-2 w-full text-[10px]">
        <thead><tr className="text-left text-muted"><th className="pb-1.5 font-medium" />{cols.map((c) => <th key={c} className="pb-1.5 text-center font-medium">{c}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.role}>
              <td className="py-1.5 pr-2"><span className="block font-semibold text-ink">{r.role}</span><span className="text-[9px] text-muted">{r.people}</span></td>
              {r.perms.map((p, i) => <td key={i} className="text-center"><span className={cn("inline-flex size-4 items-center justify-center rounded text-[9px] font-bold", p ? "bg-teal text-white" : "bg-canvas text-line-strong")}>{p ? "✓" : "–"}</span></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Locations with their own hours and chairs, shared patients. */
export async function LocationsScreen() {
  const t = await getTranslations("screens.locations");
  const items = t.raw("items") as { name: string; hours: string; chairs: string }[];
  return (
    <div className="space-y-2 p-3.5">
      {items.map((l, i) => (
        <div key={l.name} className="rounded-lg border border-line p-2.5">
          <p className="flex items-center gap-2 text-[12px] font-bold text-ink">{l.name}{i === 0 && <span className="rounded-full bg-teal-50 px-1.5 text-[9px] font-semibold text-teal-ink">{t("primary")}</span>}</p>
          <p className="text-[10px] text-muted">{l.hours} · {l.chairs}</p>
        </div>
      ))}
      <p className="text-[10px] text-muted">{t("shared")}</p>
    </div>
  );
}

/** X-rays and documents attached to the record. */
export async function DocumentsScreen() {
  const t = await getTranslations("demo.patient");
  const docs = t.raw("documents") as { name: string; kind: string }[];
  return (
    <div className="grid grid-cols-3 gap-2 p-3.5">
      {docs.map((d, i) => (
        <div key={d.name} className="overflow-hidden rounded-lg border border-line">
          <div aria-hidden className={cn("flex h-14 items-center justify-center", i === 1 ? "bg-clinical" : "bg-navy-900")}>
            {i === 1 ? <span className="h-8 w-6 rounded-sm border border-line-strong bg-white" /> : <span className="h-6 w-10 rounded-[40%] border-2 border-white/40" />}
          </div>
          <p className="truncate px-1.5 py-1 text-[9px] font-semibold text-ink">{d.name}</p>
        </div>
      ))}
    </div>
  );
}

/** Contact history on a follow-up task, with outcome. */
export async function ContactsScreen() {
  const t = await getTranslations("screens.followup");
  return (
    <div className="p-3.5">
      <p className="text-[12px] font-bold text-ink">{t("historyTitle", { patient: `${patientById("pt4").first} ${patientById("pt4").last}` })}</p>
      <ul className="mt-2 space-y-1.5">
        {(t.raw("history") as string[]).map((h, i) => (
          <li key={h} className="flex items-start gap-2 rounded-md bg-canvas px-2.5 py-1.5 text-[11px] text-ink"><span className="mt-0.5 size-1.5 shrink-0 rounded-full bg-teal" />{h}{i === 0 && <span className="ml-auto shrink-0 text-[9px] text-muted">Ana</span>}</li>
        ))}
      </ul>
      <p className="mt-2 text-[10px] text-muted">{t("assignedNote")}</p>
    </div>
  );
}

/** Patient ledger: charges from services, payments with fiscal receipt number. */
export async function BalanceScreen() {
  const t = await getTranslations("screens.balance");
  const locale = await getLocale();
  const rows = [
    { text: t("charge", { procedure: (await getTranslations("demo"))("procedures.rootCanal") }), debit: PRICES.rootCanal },
    { text: t("payment"), credit: 8000, fiscal: true },
    { text: t("charge", { procedure: (await getTranslations("demo"))("procedures.xray") }), debit: PRICES.xray },
  ];
  return (
    <div className="p-3.5">
      <ul className="divide-y divide-line rounded-lg border border-line">
        {rows.map((r) => (
          <li key={r.text} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]">
            <span><span className="text-ink">{r.text}</span>{r.fiscal && <span className="block text-[9px] text-muted">{t("fiscal")}</span>}</span>
            <span className={cn("tabular-nums", r.credit ? "text-teal-ink" : "text-ink")}>{r.debit ? formatMoney(locale, r.debit) : `− ${formatMoney(locale, r.credit!)}`}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex justify-between text-[11px]"><span className="text-muted">{t("balance")}</span><span className="font-bold tabular-nums text-red-700">{formatMoney(locale, PRICES.rootCanal + PRICES.xray - 8000)}</span></p>
    </div>
  );
}

/** Clinic expenses by category. */
export async function ExpensesScreen() {
  const t = await getTranslations("screens.expenses");
  const locale = await getLocale();
  const cats = t.raw("items") as { name: string; amount: number }[];
  const max = Math.max(...cats.map((c) => c.amount));
  return (
    <div className="space-y-2 p-3.5">
      {cats.map((c) => (
        <div key={c.name} className="text-[11px]">
          <div className="flex justify-between"><span className="text-ink">{c.name}</span><span className="tabular-nums text-muted">{formatMoney(locale, c.amount)}</span></div>
          <div className="mt-1 h-1.5 rounded-full bg-clinical"><div className="h-1.5 rounded-full bg-teal" style={{ width: `${(c.amount / max) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

const EVENTS_SHOWN = 3;

/** One doctor's appointments as events in their Google Calendar (title and time only). */
export async function GoogleCalendarScreen() {
  const t = await getTranslations("screens.googleCalendar");
  const doctor = PROVIDERS[0];
  const events = D.appointments.filter((a) => a.date === SCREEN_DAY && a.providerId === doctor.id).slice(0, EVENTS_SHOWN);
  return (
    <div className="p-3.5">
      <p className="mb-3 flex items-center gap-2 text-[12px] font-semibold text-ink"><CalendarCheck className="size-4 text-teal-ink" aria-hidden />{t("name")}<span className="font-normal text-muted">{doctor.name}</span></p>
      <ul className="space-y-1.5">
        {events.map((event) => {
          const patient = patientById(event.patientId);
          return (
            <li key={event.id} className="flex items-center gap-2.5 rounded-md bg-navy px-2.5 py-2 text-[11px] text-white">
              <span className="tabular-nums">{event.time}</span>
              <span className="truncate font-semibold">{t("event", { patient: `${patient.first} ${patient.last}` })}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The clinic's public website: opening status, request button and prices. */
export async function ClinicSiteScreen() {
  const t = await getTranslations("screens.clinicSite");
  const td = await getTranslations("demo");
  const locale = await getLocale();
  const services: ProcedureKey[] = ["control", "filling"];
  return (
    <div>
      <div className="bg-clinical px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="font-display text-base font-bold text-navy">{t("kind")}</p>
          <span className="flex items-center gap-1.5 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-teal-ink"><span className="size-1.5 rounded-full bg-teal" />{t("open")}</span>
        </div>
        <span className="mt-2.5 inline-block rounded-full bg-navy px-3 py-1.5 text-[11px] font-semibold text-white">{t("book")}</span>
      </div>
      <div className="px-4 py-3">
        <p className="text-[11px] font-bold text-ink">{t("services")}</p>
        {services.map((service) => (
          <p key={service} className="flex justify-between border-b border-line py-1.5 text-[11px] text-ink"><span>{td(`procedures.${service}`)}</span><span className="tabular-nums">{formatMoney(locale, PRICES[service])}</span></p>
        ))}
      </div>
    </div>
  );
}

/** The in-app guide: one button highlighted on a dimmed page, explained in a bubble. */
export async function GuideScreen() {
  const t = await getTranslations("screens.guide");
  return (
    <div className="h-52 bg-slate-500/60 p-3.5">
      <span className="inline-block rounded-lg bg-navy px-3 py-1.5 text-[11px] font-semibold text-white ring-4 ring-white">{t("button")}</span>
      <div className="mt-3 w-60 rounded-lg bg-white p-3 shadow-lift">
        <p className="text-[12px] font-bold text-ink">{t("title")}</p>
        <p className="mt-1 text-[11px] text-muted">{t("body")}</p>
        <div className="mt-2 flex items-center justify-between text-[10px]">
          <span className="text-muted">{t("progress")}</span>
          <span className="rounded-md bg-teal-ink px-2.5 py-1 font-semibold text-white">{t("next")}</span>
        </div>
      </div>
    </div>
  );
}
