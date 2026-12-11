import { todayIn } from "../dates";

/** Protocol numbers are printed with six digits, as in Biohem: 184 → "000184". */
const PROTOCOL_NUMBER_DIGITS = 6;

export function formatProtocolNumber(number: number): string {
  return String(number).padStart(PROTOCOL_NUMBER_DIGITS, "0");
}

/** "000184 / 2026" */
export function formatProtocolLabel(number: number, year: number): string {
  return `${formatProtocolNumber(number)} / ${year}`;
}

/** The numbering year is the calendar year in the lab's time zone (a protocol at 00:30 on 1 January is next year's). */
export function protocolYear(now: Date, timezone: string): number {
  return Number(todayIn(timezone, now).slice(0, 4));
}

/** Key of the per-location, per-year counter in `TenantCounter`. */
export function protocolCounterKey(locationId: string, year: number): string {
  return `lab_protocol:${locationId}:${year}`;
}
