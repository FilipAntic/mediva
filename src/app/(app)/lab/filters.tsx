"use client";

import { useRef, useState } from "react";
import { CalendarDays, MapPin, Search } from "lucide-react";
import { filterChip, filterField } from "@/components/lab/filter-styles";

interface Props {
  date: string;
  q: string;
  status: string;
  allLocations: boolean;
  showLocation: boolean;
  statuses: { value: string; label: string }[];
  days: { label: string; date: string }[];
}

/** While a date is typed, the field briefly holds years such as 0002; those are not loaded. */
const EARLIEST_DAY = "2000-01-01";

/** Day, search, status and location for the protocol list (GET form, so the address can be shared). */
export function ProtocolFilters({ date, q, status, allLocations, showLocation, statuses, days }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [day, setDay] = useState(date);
  const [chosenStatus, setChosenStatus] = useState(status);
  const submitSoon = () => requestAnimationFrame(() => formRef.current?.requestSubmit());

  return (
    <form ref={formRef} role="search" className="mb-5 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <input type="hidden" name="status" value={chosenStatus} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[12rem_minmax(0,1fr)_14rem_auto] md:items-end">
        <label className="block text-sm font-medium text-slate-700">
          <span className="mb-1.5 flex items-center gap-1.5"><CalendarDays className="size-4 text-slate-400" aria-hidden />Dan</span>
          <input type="date" name="date" value={day} onChange={(e) => { setDay(e.target.value); if (e.target.value >= EARLIEST_DAY) submitSoon(); }} className={filterField} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          <span className="mb-1.5 flex items-center gap-1.5"><Search className="size-4 text-slate-400" aria-hidden />Pretraga</span>
          <input type="search" name="q" defaultValue={q} placeholder="Broj protokola ili ime pacijenta" className={filterField} />
        </label>
        {showLocation ? (
          <label className="block text-sm font-medium text-slate-700">
            <span className="mb-1.5 flex items-center gap-1.5"><MapPin className="size-4 text-slate-400" aria-hidden />Laboratorija</span>
            <select name="location" defaultValue={allLocations ? "all" : ""} onChange={submitSoon} className={filterField}>
              <option value="">Moja lokacija</option>
              <option value="all">Sve lokacije</option>
            </select>
          </label>
        ) : <span className="hidden md:block" />}
        <button type="submit" className="h-11 rounded-xl bg-teal-700 px-6 text-base font-semibold text-white shadow-sm hover:bg-teal-800">Prikaži</button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {days.map((d) => (
          <button key={d.label} type="button" aria-pressed={day === d.date} onClick={() => { setDay(d.date); submitSoon(); }} className={filterChip(day === d.date)}>
            {d.label}
          </button>
        ))}
        <span className="mx-2 h-6 w-px bg-slate-200" aria-hidden />
        {[{ value: "", label: "Svi statusi" }, ...statuses].map((s) => (
          <button key={s.value} type="button" aria-pressed={chosenStatus === s.value} onClick={() => { setChosenStatus(s.value); submitSoon(); }} className={filterChip(chosenStatus === s.value)}>
            {s.label}
          </button>
        ))}
      </div>
    </form>
  );
}
