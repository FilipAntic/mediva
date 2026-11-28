import Link from "next/link";
import { addDays, addMonths, isIsoDate, startOfMonth, todayIn } from "@/lib/dates";
import { sp } from "@/server/page-helpers";
import { cn } from "@/lib/utils";

export interface Period { from: string; to: string; locationId: string | null }

/** Period from ?from&to (default: this month) and ?location (only offered with several locations). */
export function readPeriod(params: Record<string, string | string[] | undefined>, tz: string, locationIds: string[]): Period {
  const today = todayIn(tz);
  const f = sp(params.from);
  const t = sp(params.to);
  let from = f && isIsoDate(f) ? f : startOfMonth(today);
  let to = t && isIsoDate(t) ? t : today;
  if (from > to) [from, to] = [to, from];
  if (addDays(from, 366) < to) from = addDays(to, -366); // keep reports bounded
  const l = sp(params.location);
  return { from, to, locationId: l && locationIds.includes(l) ? l : null };
}

export function presets(tz: string) {
  const today = todayIn(tz);
  const thisMonth = startOfMonth(today);
  const lastMonth = addMonths(thisMonth, -1);
  return [
    { label: "Ovaj mesec", from: thisMonth, to: today },
    { label: "Prošli mesec", from: lastMonth, to: addDays(thisMonth, -1) },
    { label: "Poslednjih 90 dana", from: addDays(today, -89), to: today },
    { label: "Ova godina", from: `${today.slice(0, 4)}-01-01`, to: today },
  ];
}

export function PeriodPicker({ base, period, tz, locations }: {
  base: string;
  period: Period;
  tz: string;
  locations: { id: string; name: string }[];
}) {
  const qs = (from: string, to: string) => {
    const s = new URLSearchParams({ from, to });
    if (period.locationId) s.set("location", period.locationId);
    return `${base}?${s}`;
  };
  return (
    <div className="mb-6 flex flex-wrap items-end gap-3 print:hidden">
      <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm">
        {presets(tz).map((p) => (
          <Link
            key={p.label}
            href={qs(p.from, p.to)}
            className={cn("rounded-md px-3 py-1.5 text-sm font-medium", p.from === period.from && p.to === period.to ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-50")}
          >
            {p.label}
          </Link>
        ))}
      </div>
      <form action={base} className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-slate-500">Od<input type="date" name="from" defaultValue={period.from} className="mt-0.5 block h-9 rounded-lg border border-slate-200 px-2 text-sm text-slate-900" /></label>
        <label className="text-xs text-slate-500">Do<input type="date" name="to" defaultValue={period.to} className="mt-0.5 block h-9 rounded-lg border border-slate-200 px-2 text-sm text-slate-900" /></label>
        {locations.length > 1 && (
          <label className="text-xs text-slate-500">Lokacija
            <select name="location" defaultValue={period.locationId ?? ""} className="mt-0.5 block h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900">
              <option value="">Sve lokacije</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
        )}
        <button type="submit" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium shadow-sm hover:bg-slate-50">Prikaži</button>
      </form>
    </div>
  );
}
