"use client";

import { useRef, useState } from "react";
import { CalendarDays, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ReportOption {
  key: string;
  label: string;
  description: string;
}

interface Props {
  reports: ReportOption[];
  report: string;
  from: string;
  to: string;
  location: string;
  locations: { id: string; name: string }[];
  presets: { label: string; from: string; to: string }[];
}

const field =
  "h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20";

/** Report choice, period and lab; a GET form so every report has its own shareable, printable address. */
export function ReportFilters({ reports, report, from, to, location, locations, presets }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [period, setPeriod] = useState({ from, to });
  const [selected, setSelected] = useState(report);
  const submitSoon = () => requestAnimationFrame(() => formRef.current?.requestSubmit());

  return (
    <form ref={formRef} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:hidden">
      <input type="hidden" name="report" value={selected} />
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-slate-900">Izveštaj</legend>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
          {reports.map((r) => (
            <button
              key={r.key} type="button" aria-pressed={selected === r.key}
              onClick={() => { setSelected(r.key); submitSoon(); }}
              className={cn(
                "rounded-xl border px-4 py-3 text-left transition-colors",
                selected === r.key ? "border-teal-700 bg-teal-50 ring-1 ring-teal-700" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50",
              )}
            >
              <span className="block text-base font-semibold text-slate-900">{r.label}</span>
              <span className="mt-0.5 block text-sm text-slate-600">{r.description}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_1fr_1.2fr_auto] md:items-end">
        <label className="block text-sm font-medium text-slate-700">
          <span className="mb-1.5 flex items-center gap-1.5"><CalendarDays className="size-4 text-slate-400" aria-hidden />Od</span>
          <input type="date" name="from" value={period.from} onChange={(e) => setPeriod((p) => ({ ...p, from: e.target.value }))} className={field} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          <span className="mb-1.5 flex items-center gap-1.5"><CalendarDays className="size-4 text-slate-400" aria-hidden />Do</span>
          <input type="date" name="to" value={period.to} min={period.from} onChange={(e) => setPeriod((p) => ({ ...p, to: e.target.value }))} className={field} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          <span className="mb-1.5 flex items-center gap-1.5"><MapPin className="size-4 text-slate-400" aria-hidden />Laboratorija</span>
          <select name="location" defaultValue={location} className={field}>
            <option value="all">Sve lokacije</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <button type="submit" className="h-11 rounded-xl bg-teal-700 px-6 text-base font-semibold text-white shadow-sm hover:bg-teal-800">Prikaži</button>
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Brz izbor perioda">
        {presets.map((p) => {
          const active = p.from === period.from && p.to === period.to;
          return (
            <button
              key={p.label} type="button" aria-pressed={active}
              onClick={() => { setPeriod({ from: p.from, to: p.to }); submitSoon(); }}
              className={cn("h-9 rounded-full border px-4 text-sm font-medium", active ? "border-teal-700 bg-teal-700 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50")}
            >
              {p.label}
            </button>
          );
        })}
      </div>
    </form>
  );
}
