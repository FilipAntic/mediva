import type { AppointmentStatus } from "@prisma/client";
import { addDays, dayRangeUtc, formatIsoDate, todayIn, utcToZoned } from "@/lib/dates";
import { toInternationalDigits } from "@/lib/phone";

/**
 * Appointment reminders, the pure rules: which day is reminded and what one appointment gets.
 * A reminder carries only the clinic's name, the date and the time: never a treatment, a tooth or a diagnosis
 * (same rule as the follow-up drafts in ../followup-messages.ts).
 */

/** Appointments still ahead of the patient; any other status gets no reminder. */
const STATUSES_TO_REMIND: ReadonlySet<AppointmentStatus> = new Set(["scheduled", "confirmed"]);

export type ReminderSkipReason = "no_consent" | "invalid_phone";

export interface ReminderCandidate {
  startsAt: Date;
  status: AppointmentStatus;
  patientPhone: string | null;
  /** The patient's latest `reminders_sms` consent is granted. */
  hasReminderConsent: boolean;
  clinicName: string;
  timeZone: string;
}

export type ReminderPlan =
  | { kind: "send"; toDigits: string; templateParameters: [clinicName: string, date: string, time: string] }
  | { kind: "skip"; reason: ReminderSkipReason }
  | { kind: "ignore" };

/** Tomorrow in the clinic's time zone: its date and the [start, end) UTC instants that cover it. */
export function reminderDay(now: Date, timeZone: string): { date: string; start: Date; end: Date } {
  const date = addDays(todayIn(timeZone, now), 1);
  return { date, ...dayRangeUtc(date, timeZone) };
}

export function planAppointmentReminder(candidate: ReminderCandidate): ReminderPlan {
  if (!STATUSES_TO_REMIND.has(candidate.status)) return { kind: "ignore" };
  if (!candidate.hasReminderConsent) return { kind: "skip", reason: "no_consent" };
  const toDigits = toInternationalDigits(candidate.patientPhone);
  if (!toDigits) return { kind: "skip", reason: "invalid_phone" };
  const local = utcToZoned(candidate.startsAt, candidate.timeZone);
  return { kind: "send", toDigits, templateParameters: [candidate.clinicName, formatIsoDate(local.date, "long"), local.time] };
}
