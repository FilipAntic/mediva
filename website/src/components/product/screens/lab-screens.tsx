import { getTranslations } from "next-intl/server";
import { ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** Screens of the laboratory edition. Fictional people and results; the same protocol runs through all of them. */
const PROTOCOL_NUMBER = "000184 / 2026";
const PATIENT = "Ana Primer";
const ORGANISM = "Escherichia coli";
const COLONY_COUNT = ">10^5 CFU/ml";

type Susceptibility = "R" | "I" | "S";
const SUSCEPTIBILITY_TONE: Record<Susceptibility, string> = { R: "bg-red-50 text-red-700", I: "bg-amber-soft text-amber-ink", S: "bg-teal-50 text-teal-ink" };
const SUSCEPTIBILITIES: Susceptibility[] = ["R", "S", "S", "I", "S"];

type BadgeTone = "done" | "pending" | "cancelled";
const BADGE_TONE: Record<BadgeTone, string> = { done: "bg-teal-50 text-teal-ink", pending: "bg-amber-soft text-amber-ink", cancelled: "bg-red-50 text-red-700" };

function Badge({ tone, children }: { tone: BadgeTone; children: React.ReactNode }) {
  return <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold", BADGE_TONE[tone])}>{children}</span>;
}

/** One protocol: patient, who referred, and each analysis with its result and status. */
export async function LabProtocolScreen() {
  const t = await getTranslations("screens.labProtocol");
  const analyses = t.raw("analyses") as { name: string; result: string; isDone: boolean }[];
  return (
    <div className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-display text-lg font-bold tabular-nums text-ink">{t("title")} {PROTOCOL_NUMBER}</p>
        <Badge tone="pending">{t("pending")}</Badge>
      </div>
      <p className="mt-0.5 text-[12px] font-semibold text-ink">{PATIENT}</p>
      <p className="text-[11px] text-muted">{t("meta")}</p>
      <ul className="mt-3 space-y-2">
        {analyses.map((analysis) => (
          <li key={analysis.name} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2">
            <ChevronDown className="size-3.5 shrink-0 -rotate-90 text-muted" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] font-semibold text-ink">{analysis.name}</span>
              <span className="block truncate text-[11px] text-muted">{analysis.result}</span>
            </span>
            <Badge tone={analysis.isDone ? "done" : "pending"}>{t(analysis.isDone ? "done" : "pending")}</Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Entering an isolate and its antibiogram (R/I/S per antibiotic). */
export async function LabAntibiogramScreen() {
  const t = await getTranslations("screens.labAntibiogram");
  const antibiotics = t.raw("antibiotics") as string[];
  return (
    <div className="p-4">
      <div className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2">
        <span>
          <span className="block text-[10px] text-muted">{t("isolate")}</span>
          <span className="block text-[12px] font-semibold italic text-ink">{ORGANISM}</span>
        </span>
        <span className="text-[11px] tabular-nums text-muted">{COLONY_COUNT}</span>
      </div>
      <p className="mt-3 text-[12px] font-bold text-ink">{t("title")}</p>
      <p className="text-[10px] text-muted">{t("legend")}</p>
      <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-[11px] text-muted"><Search className="size-3" aria-hidden />{t("search")}</p>
      <ul className="mt-2 divide-y divide-line">
        {antibiotics.map((name, index) => (
          <li key={name} className="flex items-center justify-between gap-2 py-1.5 text-[11px] text-ink">
            <span>{name}</span>
            <span className="flex gap-1">
              {(["R", "I", "S"] as const).map((value) => (
                <span key={value} className={cn("flex size-5 items-center justify-center rounded text-[10px] font-bold", SUSCEPTIBILITIES[index] === value ? SUSCEPTIBILITY_TONE[value] : "text-line-strong ring-1 ring-inset ring-line")}>{value}</span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The printed result, as the patient gets it. */
export async function LabResultScreen() {
  const t = await getTranslations("screens.labResult");
  const antibiogram = await getTranslations("screens.labAntibiogram");
  const antibiotics = antibiogram.raw("antibiotics") as string[];
  const rows = t.raw("rows") as { label: string; value: string }[];
  return (
    <div className="bg-canvas p-4">
      <div className="mx-auto max-w-sm bg-white p-5 shadow-soft">
        <div className="flex items-start justify-between gap-3 border-b-2 border-teal pb-2">
          <span>
            <span className="block text-[12px] font-bold text-ink">{t("lab")}</span>
            <span className="block text-[9px] text-muted">{t("address")}</span>
          </span>
          <span className="text-right">
            <span className="block text-[8px] text-muted">{t("number")}</span>
            <span className="block text-[12px] font-bold tabular-nums text-ink">{PROTOCOL_NUMBER}</span>
          </span>
        </div>
        <p className="mt-3 text-center text-[11px] font-bold text-ink">{t("title")}</p>
        <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 bg-canvas p-2 text-[9px]">
          {rows.map((row) => <div key={row.label} className="flex gap-1"><dt className="text-muted">{row.label}:</dt><dd className="text-ink">{row.value}</dd></div>)}
        </dl>
        <p className="mt-3 border-b border-line pb-0.5 text-[10px] font-bold text-ink">1. {t("analysis")}</p>
        <p className="mt-1 text-[10px] text-ink"><span className="text-muted">{t("result")}:</span> <strong>{ORGANISM} {COLONY_COUNT}</strong></p>
        <p className="mt-2 text-[9px] font-semibold text-ink">{antibiogram("title")}</p>
        <ul className="grid grid-cols-2 gap-x-4 text-[9px] text-ink">
          {antibiotics.map((name, index) => <li key={name} className="flex justify-between border-b border-line/60 py-0.5"><span className="truncate">{name}</span><strong>{SUSCEPTIBILITIES[index]}</strong></li>)}
        </ul>
      </div>
    </div>
  );
}

/** The protocol book: every number in order, the cancelled one included. */
export async function LabBookScreen() {
  const t = await getTranslations("screens.labBook");
  const rows = t.raw("rows") as { number: string; patient: string; analysis: string; result: string; isCancelled: boolean }[];
  return (
    <div className="p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-ink">{t("title")}</p>
        <span className="rounded-md border border-line px-2 py-1 text-[10px] font-semibold text-ink">{t("export")}</span>
      </div>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {rows.map((row) => (
          <li key={row.number} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-2 py-2 text-[11px]">
            <span className="font-semibold tabular-nums text-ink">{row.number}</span>
            <span className="min-w-0">
              <span className={cn("block truncate font-semibold text-ink", row.isCancelled && "line-through")}>{row.patient}</span>
              <span className="block truncate text-[10px] text-muted">{row.analysis}</span>
            </span>
            {row.isCancelled ? <Badge tone="cancelled">{row.result}</Badge> : <span className="text-[10px] text-ink">{row.result}</span>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[10px] text-muted">{t("note")}</p>
    </div>
  );
}
