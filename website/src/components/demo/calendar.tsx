"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { CHAIRS, PROVIDERS, addDays, patientById, providerById, startOfWeek, weekday, type Appointment, type DemoData } from "./data";
import { useDemoFormat } from "./use-format";
import { StatusPill } from "./ui";
import { cn } from "@/lib/utils";

const START = 8 * 60;
const END = 18 * 60;
const PX = 1.1; // px per minute

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

function Detail({ a, onClose, onOpenPatient }: { a: Appointment | null; onClose: () => void; onOpenPatient: (id: string) => void }) {
  const t = useTranslations("demo");
  const fmt = useDemoFormat();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (a && !d.open) d.showModal();
    if (!a && d.open) d.close();
  }, [a]);
  const p = a ? patientById(a.patientId) : null;
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="appt-title" className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-line p-0 shadow-product backdrop:bg-navy-950/40">
      {a && p && (
        <div>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h3 id="appt-title" className="font-display font-bold">{t("calendar.detail.title")}</h3>
            <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-canvas"><X className="size-4" aria-hidden /><span className="sr-only">{t("calendar.detail.close")}</span></button>
          </div>
          <dl className="grid grid-cols-[7rem_1fr] gap-y-2.5 px-5 py-4 text-sm">
            <dt className="text-muted">{t("calendar.detail.patient")}</dt><dd className="font-semibold">{p.first} {p.last}</dd>
            <dt className="text-muted">{t("calendar.detail.time")}</dt><dd>{fmt.date(a.date)} · {a.time}</dd>
            <dt className="text-muted">{t("calendar.detail.duration")}</dt><dd>{t("calendar.detail.minutes", { minutes: a.duration })}</dd>
            <dt className="text-muted">{t("calendar.detail.provider")}</dt><dd>{providerById(a.providerId).name}</dd>
            <dt className="text-muted">{t("calendar.detail.chair")}</dt><dd>{CHAIRS[a.chair]}</dd>
            <dt className="text-muted">{t("calendar.detail.procedure")}</dt><dd>{t(`procedures.${a.procedure}`)}</dd>
            <dt className="text-muted">{t("calendar.detail.status")}</dt><dd><StatusPill status={a.status} label={t(`status.${a.status}`)} /></dd>
          </dl>
          <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
            <button type="button" onClick={onClose} className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-canvas">{t("calendar.detail.close")}</button>
            <button type="button" onClick={() => { onClose(); onOpenPatient(a.patientId); }} className="rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-700">{t("calendar.detail.openPatient")}</button>
          </div>
        </div>
      )}
    </dialog>
  );
}

export function Calendar({ data, onOpenPatient }: { data: DemoData; onOpenPatient: (id: string) => void }) {
  const t = useTranslations("demo");
  const fmt = useDemoFormat();
  const [view, setView] = useState<"day" | "week">("day");
  const [date, setDate] = useState(data.today);
  const [open, setOpen] = useState<Appointment | null>(null);
  const step = view === "day" ? 1 : 7;
  const dayAppts = (d: string) => data.appointments.filter((a) => a.date === d).sort((a, b) => a.time.localeCompare(b.time));
  const week = Array.from({ length: 6 }, (_, i) => addDays(startOfWeek(date), i));
  const hours = Array.from({ length: (END - START) / 60 + 1 }, (_, i) => START / 60 + i);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-full border border-line bg-white">
          <button type="button" onClick={() => setDate(addDays(date, -step))} className="rounded-l-full p-2 hover:bg-canvas"><ChevronLeft className="size-4" aria-hidden /><span className="sr-only">{t("calendar.prev")}</span></button>
          <button type="button" onClick={() => setDate(data.today)} className="border-x border-line px-3 py-1.5 text-sm font-semibold hover:bg-canvas">{t("calendar.today")}</button>
          <button type="button" onClick={() => setDate(addDays(date, step))} className="rounded-r-full p-2 hover:bg-canvas"><ChevronRight className="size-4" aria-hidden /><span className="sr-only">{t("calendar.next")}</span></button>
        </div>
        <label className="sr-only" htmlFor="demo-date">{t("calendar.date")}</label>
        <input id="demo-date" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="h-9 rounded-full border border-line bg-white px-3 text-sm" />
        <div role="radiogroup" aria-label={t("calendar.view")} className="ml-auto flex rounded-full border border-line bg-white p-0.5">
          {(["day", "week"] as const).map((v) => (
            <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => setView(v)}
              className={cn("rounded-full px-3.5 py-1.5 text-sm font-semibold", view === v ? "bg-navy text-white" : "text-muted hover:text-ink")}>{t(`calendar.${v}`)}</button>
          ))}
        </div>
      </div>
      <p className="text-sm font-semibold first-letter:uppercase" aria-live="polite">
        {view === "day" ? fmt.date(date, "long") : `${fmt.date(week[0])} – ${fmt.date(week[5])}`}
        {view === "day" && <span className="ml-2 font-normal text-muted normal-case">{weekday(date) === 7 ? t("calendar.closed") : t("calendar.count", { count: dayAppts(date).length })}</span>}
      </p>

      {view === "day" ? (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <div className="grid min-w-[34rem] grid-cols-[3.5rem_1fr_1fr]">
            <div className="border-b border-line" />
            {PROVIDERS.map((p) => (
              <div key={p.id} className="flex items-center gap-2 border-b border-l border-line px-3 py-2 text-sm font-semibold">
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: p.color }} />{p.name}
              </div>
            ))}
            <div className="relative" style={{ height: (END - START) * PX }}>
              {hours.map((h) => <span key={h} className="absolute right-2 -translate-y-2 text-[11px] tabular-nums text-muted" style={{ top: (h * 60 - START) * PX }}>{String(h).padStart(2, "0")}:00</span>)}
            </div>
            {PROVIDERS.map((p) => (
              <div key={p.id} className="relative border-l border-line" style={{ height: (END - START) * PX }}>
                {hours.map((h) => <div key={h} aria-hidden className="absolute inset-x-0 border-t border-line/70" style={{ top: (h * 60 - START) * PX }} />)}
                {dayAppts(date).filter((a) => a.providerId === p.id).map((a) => {
                  const pt = patientById(a.patientId);
                  return (
                    <button key={a.id} type="button" onClick={() => setOpen(a)}
                      className={cn("absolute inset-x-1.5 overflow-hidden rounded-lg border-l-[3px] bg-clinical/80 px-2 py-1 text-left text-xs shadow-sm transition hover:z-10 hover:shadow-lift focus-visible:z-10", a.status === "cancelled" || a.status === "noShow" ? "opacity-60" : "")}
                      style={{ top: (toMin(a.time) - START) * PX + 1, height: Math.max(a.duration * PX - 2, 22), borderLeftColor: p.color }}>
                      <span className="block truncate font-semibold text-ink">{a.time} · {pt.first} {pt.last}</span>
                      <span className="block truncate text-muted">{t(`procedures.${a.procedure}`)}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          {dayAppts(date).length === 0 && <p className="border-t border-line p-4 text-center text-sm text-muted">{t("calendar.empty")}</p>}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {week.map((d) => (
            <div key={d} className={cn("rounded-xl border bg-white p-3", d === data.today ? "border-teal" : "border-line")}>
              <button type="button" onClick={() => { setDate(d); setView("day"); }} className="mb-2 text-left text-sm font-bold first-letter:uppercase hover:underline">{fmt.date(d, "weekday")}</button>
              <ul className="space-y-1.5">
                {dayAppts(d).map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => setOpen(a)} className="w-full rounded-lg border-l-[3px] bg-canvas px-2 py-1 text-left text-xs hover:bg-clinical" style={{ borderLeftColor: providerById(a.providerId).color }}>
                      <span className="font-semibold tabular-nums">{a.time}</span> {patientById(a.patientId).last}
                      <span className="block truncate text-muted">{t(`procedures.${a.procedure}`)}</span>
                    </button>
                  </li>
                ))}
                {dayAppts(d).length === 0 && <li className="text-xs text-muted">{t("calendar.empty")}</li>}
              </ul>
            </div>
          ))}
        </div>
      )}
      <Detail a={open} onClose={() => setOpen(null)} onOpenPatient={onOpenPatient} />
    </div>
  );
}
