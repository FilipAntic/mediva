import { TZDate } from "@date-fns/tz";

/**
 * Date helpers. Conventions:
 * - "ISO date" = calendar date string "YYYY-MM-DD" (no timezone).
 * - "time" = "HH:mm" wall-clock time in the clinic's timezone.
 * - Instants are JS Dates (UTC).
 */

export const DISPLAY_LOCALE = "sr-Latn-RS";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isTime(value: string): boolean {
  return TIME_RE.test(value);
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Wall-clock date+time in `tz` → UTC instant. */
export function zonedToUtc(isoDate: string, time: string, tz: string): Date {
  const [y, mo, d] = isoDate.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  return new Date(new TZDate(y, mo - 1, d, h, mi, 0, tz).getTime());
}

export interface ZonedParts {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  /** ISO weekday, 1 = Monday … 7 = Sunday */
  weekday: number;
  minutes: number; // minutes since local midnight
}

/** UTC instant → wall-clock parts in `tz`. */
export function utcToZoned(instant: Date, tz: string): ZonedParts {
  const z = new TZDate(instant.getTime(), tz);
  const date = `${z.getFullYear()}-${String(z.getMonth() + 1).padStart(2, "0")}-${String(z.getDate()).padStart(2, "0")}`;
  const time = `${String(z.getHours()).padStart(2, "0")}:${String(z.getMinutes()).padStart(2, "0")}`;
  const dow = z.getDay();
  return { date, time, weekday: dow === 0 ? 7 : dow, minutes: z.getHours() * 60 + z.getMinutes() };
}

/** Today's calendar date in `tz`. */
export function todayIn(tz: string, now: Date = new Date()): string {
  return utcToZoned(now, tz).date;
}

/** [start, end) UTC instants covering the local calendar day in `tz` (DST-safe). */
export function dayRangeUtc(isoDate: string, tz: string): { start: Date; end: Date } {
  return { start: zonedToUtc(isoDate, "00:00", tz), end: zonedToUtc(addDays(isoDate, 1), "00:00", tz) };
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function addMonths(isoDate: string, months: number): string {
  const [y, m] = isoDate.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + months, 1));
  return d.toISOString().slice(0, 10);
}

/** ISO weekday (1 = Monday) of a calendar date. */
export function isoWeekday(isoDate: string): number {
  const dow = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
  return dow === 0 ? 7 : dow;
}

/** Monday of the week containing `isoDate`. */
export function startOfIsoWeek(isoDate: string): string {
  return addDays(isoDate, 1 - isoWeekday(isoDate));
}

export function startOfMonth(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

/** 6×7 grid of dates (Monday-first) covering the month of `isoDate`. */
export function monthGrid(isoDate: string): string[] {
  const first = startOfIsoWeek(startOfMonth(isoDate));
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
}

// ── Formatting (always pass the clinic timezone) ─────────────────────────────

export function formatDate(instant: Date, tz: string): string {
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: tz }).format(instant);
}

export function formatDateTime(instant: Date, tz: string): string {
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: tz,
  }).format(instant);
}

export function formatTime(instant: Date, tz: string): string {
  return utcToZoned(instant, tz).time;
}

/** Format a calendar date (YYYY-MM-DD), e.g. "subota, 28. novembar 2026." */
export function formatIsoDate(isoDate: string, style: "long" | "short" | "weekdayShort" = "short"): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  const opts: Intl.DateTimeFormatOptions =
    style === "long"
      ? { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }
      : style === "weekdayShort"
        ? { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" }
        : { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" };
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, opts).format(d);
}

export function formatMonth(isoDate: string): string {
  const d = new Date(`${isoDate.slice(0, 7)}-15T12:00:00Z`);
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}

/** Age in full years at `onIsoDate`. */
export function ageInYears(dateOfBirth: Date, onIsoDate: string): number {
  const dob = dateOfBirth.toISOString().slice(0, 10);
  const [by, bm, bd] = dob.split("-").map(Number);
  const [y, m, d] = onIsoDate.split("-").map(Number);
  let age = y - by;
  if (m < bm || (m === bm && d < bd)) age -= 1;
  return age;
}

/** Calendar-aware month addition that keeps the day (clamped to month end): 2026-01-31 + 1 → 2026-02-28. */
export function addMonthsKeepDay(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}
