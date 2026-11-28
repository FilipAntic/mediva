"use client";

import { useState } from "react";
import { t } from "@/i18n";
import type { WorkingHours } from "@/lib/validation";

export const WEEK_DAYS = ["1", "2", "3", "4", "5", "6", "7"] as const;

function DayRow({ day, intervals }: { day: (typeof WEEK_DAYS)[number]; intervals: { start: string; end: string }[] }) {
  const [open, setOpen] = useState(intervals.length > 0);
  const [split, setSplit] = useState(intervals.length > 1);
  const first = intervals[0] ?? { start: "08:00", end: "16:00" };
  const second = intervals[1] ?? { start: "", end: "" };
  const time = "h-9 w-28 rounded-lg border border-slate-300 px-2 text-sm disabled:bg-slate-50 disabled:text-slate-400";
  return (
    <div className="flex flex-wrap items-center gap-3 py-2">
      <label className="flex w-36 items-center gap-2 text-sm font-medium text-slate-800">
        <input type="checkbox" name={`wh_${day}_open`} checked={open} onChange={(e) => setOpen(e.target.checked)} className="size-4 rounded border-slate-300" />
        {t.weekdays[day]}
      </label>
      {open ? (
        <>
          <input type="time" step={300} name={`wh_${day}_start`} defaultValue={first.start} className={time} aria-label={`${t.weekdays[day]} od`} />
          <span className="text-slate-400">–</span>
          <input type="time" step={300} name={`wh_${day}_end`} defaultValue={first.end} className={time} aria-label={`${t.weekdays[day]} do`} />
          {split ? (
            <>
              <span className="text-sm text-slate-500">i</span>
              <input type="time" step={300} name={`wh_${day}_start2`} defaultValue={second.start} className={time} aria-label={`${t.weekdays[day]} druga smena od`} />
              <span className="text-slate-400">–</span>
              <input type="time" step={300} name={`wh_${day}_end2`} defaultValue={second.end} className={time} aria-label={`${t.weekdays[day]} druga smena do`} />
              <button type="button" className="text-xs text-slate-500 hover:underline" onClick={() => setSplit(false)}>ukloni pauzu</button>
            </>
          ) : (
            <button type="button" className="text-xs text-teal-700 hover:underline" onClick={() => setSplit(true)}>+ podeljeno radno vreme</button>
          )}
        </>
      ) : (
        <span className="text-sm text-slate-400">Ne radi</span>
      )}
    </div>
  );
}

/** Weekly hours editor; posts wh_<day>_open/start/end/start2/end2 (parsed by parseWorkingHours on the server). */
export function WorkingHoursFields({ value }: { value: WorkingHours }) {
  return (
    <div className="divide-y divide-slate-100">
      {WEEK_DAYS.map((d) => <DayRow key={d} day={d} intervals={value[d] ?? []} />)}
    </div>
  );
}
