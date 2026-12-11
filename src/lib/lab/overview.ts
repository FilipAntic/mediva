import type { LabResult } from "@prisma/client";
import { utcToZoned } from "../dates";
import { toPara } from "../money";

/** One analysis that counts for the year overview (not removed, protocol not cancelled). */
export interface OverviewAnalysis {
  createdAt: Date;
  locationName: string;
  testTypeName: string;
  price: { toString(): string } | null;
  result: LabResult | null;
  isDone: boolean;
}

export const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "Maj", "Jun", "Jul", "Avg", "Sep", "Okt", "Nov", "Dec"] as const;

export interface LabOverview {
  year: number;
  /** Location names in a stable order (alphabetical), so each keeps its color. */
  locations: string[];
  months: { label: string; countByLocation: Record<string, number>; valueByLocation: Record<string, bigint> }[];
  byLocation: { name: string; count: number; value: bigint }[];
  byType: { name: string; count: number; value: bigint }[];
  totalCount: number;
  totalValue: bigint;
  /** Share of finished results that were positive, 0–100; null when nothing is finished yet. */
  positiveRate: number | null;
  pendingCount: number;
  thisMonth: { count: number; value: bigint } | null;
}

function bump<K>(map: Map<K, { count: number; value: bigint }>, key: K, value: bigint) {
  const entry = map.get(key) ?? { count: 0, value: BigInt(0) };
  map.set(key, { count: entry.count + 1, value: entry.value + value });
}

/** Biohem's dashboard for one year: per month and lab, per lab, per kind of analysis. Values in para. */
export function summarizeYear(analyses: readonly OverviewAnalysis[], opts: { year: number; timezone: string; now: Date }): LabOverview {
  const locations = [...new Set(analyses.map((a) => a.locationName))].sort((a, b) => a.localeCompare(b, "sr"));
  const months = MONTH_LABELS.map((label) => ({
    label,
    countByLocation: Object.fromEntries(locations.map((l) => [l, 0])) as Record<string, number>,
    valueByLocation: Object.fromEntries(locations.map((l) => [l, BigInt(0)])) as Record<string, bigint>,
  }));
  const byLocation = new Map<string, { count: number; value: bigint }>();
  const byType = new Map<string, { count: number; value: bigint }>();
  const today = utcToZoned(opts.now, opts.timezone).date;
  const currentMonth = today.startsWith(`${opts.year}-`) ? Number(today.slice(5, 7)) - 1 : null;
  let totalValue = BigInt(0);
  let finished = 0;
  let positive = 0;
  let pendingCount = 0;
  const thisMonth = { count: 0, value: BigInt(0) };

  for (const a of analyses) {
    const month = Number(utcToZoned(a.createdAt, opts.timezone).date.slice(5, 7)) - 1;
    const value = toPara(a.price);
    months[month].countByLocation[a.locationName] += 1;
    months[month].valueByLocation[a.locationName] += value;
    bump(byLocation, a.locationName, value);
    bump(byType, a.testTypeName, value);
    totalValue += value;
    if (a.isDone && a.result) {
      finished++;
      if (a.result === "positive") positive++;
    }
    if (!a.isDone) pendingCount++;
    if (month === currentMonth) {
      thisMonth.count++;
      thisMonth.value += value;
    }
  }

  const sorted = (map: Map<string, { count: number; value: bigint }>) =>
    [...map.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "sr"));
  return {
    year: opts.year,
    locations,
    months,
    byLocation: sorted(byLocation),
    byType: sorted(byType),
    totalCount: analyses.length,
    totalValue,
    positiveRate: finished ? Math.round((positive / finished) * 1000) / 10 : null,
    pendingCount,
    thisMonth: currentMonth === null ? null : thisMonth,
  };
}
