import type { WeeklyHours } from "@/server/sites-api";

/**
 * "Otvoreno sada · do 19:00" / "Zatvoreno · otvaramo sutra u 09:00", from the clinic's weekly hours in the
 * clinic's own time zone (a visitor abroad still sees the clinic's local status). Pure: the clock is passed in.
 */
export interface OpenStatus {
  isOpen: boolean;
  label: string;
}

const DAYS_AHEAD_TO_SEARCH = 7;
const WEEKDAY_NAMES = ["ponedeljak", "utorak", "sredu", "četvrtak", "petak", "subotu", "nedelju"];
const WEEKDAY_INDEX: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

function clinicClock(now: Date, timezone: string): { weekday: number; time: string } {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { weekday: WEEKDAY_INDEX[part("weekday")] ?? 1, time: `${part("hour")}:${part("minute")}` };
}

const slotsOf = (weekly: WeeklyHours, weekday: number) =>
  [...(weekly[String(weekday) as keyof WeeklyHours] ?? [])].sort((a, b) => a.start.localeCompare(b.start));

export function describeOpenStatus(weekly: WeeklyHours, timezone: string, now: Date): OpenStatus | null {
  const { weekday, time } = clinicClock(now, timezone);
  const current = slotsOf(weekly, weekday).find((s) => s.start <= time && time < s.end);
  if (current) return { isOpen: true, label: `Otvoreno sada · do ${current.end}` };

  const laterToday = slotsOf(weekly, weekday).find((s) => s.start > time);
  if (laterToday) return { isOpen: false, label: `Zatvoreno · otvaramo danas u ${laterToday.start}` };
  for (let ahead = 1; ahead <= DAYS_AHEAD_TO_SEARCH; ahead++) {
    const day = ((weekday - 1 + ahead) % 7) + 1;
    const first = slotsOf(weekly, day)[0];
    if (!first) continue;
    const when = ahead === 1 ? "sutra" : `u ${WEEKDAY_NAMES[day - 1]}`;
    return { isOpen: false, label: `Zatvoreno · otvaramo ${when} u ${first.start}` };
  }
  return null;
}
