/**
 * Pure scheduling rules — no database access. Reusable by any clinic vertical.
 */
import type { AppointmentStatusValue, WorkingHours } from "@/lib/validation";
import { addDays, dayRangeUtc, isoWeekday, timeToMinutes, zonedToUtc } from "@/lib/dates";

/** Statuses that occupy time in the calendar. */
export const BLOCKING_STATUSES: readonly AppointmentStatusValue[] = ["scheduled", "confirmed", "arrived", "in_progress", "completed"];

/** Statuses whose time/participants may still be edited. */
export const EDITABLE_STATUSES: readonly AppointmentStatusValue[] = ["scheduled", "confirmed"];

/**
 * Allowed status transitions. Terminal: completed.
 * cancelled / no_show can be reverted to scheduled (correcting a mistake) — conflicts are re-checked.
 */
export const STATUS_TRANSITIONS: Record<AppointmentStatusValue, readonly AppointmentStatusValue[]> = {
  scheduled: ["confirmed", "arrived", "cancelled", "no_show"],
  confirmed: ["scheduled", "arrived", "cancelled", "no_show"],
  arrived: ["in_progress", "completed", "cancelled", "no_show"],
  in_progress: ["completed"],
  completed: [],
  cancelled: ["scheduled"],
  no_show: ["scheduled"],
};

export function canTransition(from: AppointmentStatusValue, to: AppointmentStatusValue): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

export function isBlocking(status: AppointmentStatusValue): boolean {
  return BLOCKING_STATUSES.includes(status);
}

export interface TimeRange {
  start: Date;
  end: Date;
}

/** Half-open interval overlap: [a.start, a.end) ∩ [b.start, b.end) ≠ ∅ */
export function overlaps(a: TimeRange, b: TimeRange): boolean {
  return a.start < b.end && b.start < a.end;
}

export interface ScheduledItem extends TimeRange {
  id: string;
  providerId: string;
  resourceId: string | null;
  status: AppointmentStatusValue;
}

export interface Candidate extends TimeRange {
  id?: string;
  providerId: string;
  resourceId: string | null;
}

export interface Conflict {
  appointmentId: string;
  reason: "provider" | "resource";
}

/** Existing blocking appointments that clash with `candidate` on provider or resource. */
export function findConflicts(candidate: Candidate, existing: readonly ScheduledItem[]): Conflict[] {
  const out: Conflict[] = [];
  for (const e of existing) {
    if (e.id === candidate.id || !isBlocking(e.status) || !overlaps(candidate, e)) continue;
    if (e.providerId === candidate.providerId) out.push({ appointmentId: e.id, reason: "provider" });
    else if (candidate.resourceId && e.resourceId === candidate.resourceId) out.push({ appointmentId: e.id, reason: "resource" });
  }
  return out;
}

/** Working intervals for a calendar date as UTC ranges. */
export function workingRangesUtc(isoDate: string, workingHours: WorkingHours, tz: string): TimeRange[] {
  const key = String(isoWeekday(isoDate)) as keyof WorkingHours;
  return (workingHours[key] ?? []).map((i) => ({
    start: zonedToUtc(isoDate, i.start, tz),
    end: i.end === "24:00" ? zonedToUtc(addDays(isoDate, 1), "00:00", tz) : zonedToUtc(isoDate, i.end, tz),
  }));
}

/** True if [start, end) lies fully inside the clinic's working hours on that day. */
export function isWithinWorkingHours(range: TimeRange, isoDate: string, workingHours: WorkingHours, tz: string): boolean {
  return workingRangesUtc(isoDate, workingHours, tz).some((w) => range.start >= w.start && range.end <= w.end);
}

export interface SlotQuery {
  date: string;
  tz: string;
  workingHours: WorkingHours;
  slotIntervalMin: number;
  durationMin: number;
  /** Ranges already occupied (for the provider and/or resource). */
  busy: readonly TimeRange[];
  /** Slots starting before this instant are excluded (e.g. now). */
  notBefore?: Date;
}

/**
 * Free start times on `date` where an appointment of `durationMin` fits inside working hours
 * without overlapping `busy`. Slots are aligned to `slotIntervalMin` from each interval start.
 */
export function availableSlots(q: SlotQuery): Date[] {
  const slots: Date[] = [];
  const stepMs = q.slotIntervalMin * 60_000;
  const durMs = q.durationMin * 60_000;
  const { start: dayStart, end: dayEnd } = dayRangeUtc(q.date, q.tz);
  for (const w of workingRangesUtc(q.date, q.workingHours, q.tz)) {
    for (let t = w.start.getTime(); t + durMs <= w.end.getTime(); t += stepMs) {
      const range = { start: new Date(t), end: new Date(t + durMs) };
      if (range.start < dayStart || range.start >= dayEnd) continue;
      if (q.notBefore && range.start < q.notBefore) continue;
      if (q.busy.some((b) => overlaps(range, b))) continue;
      slots.push(range.start);
    }
  }
  return slots;
}

/** Minutes between two instants. */
export function durationMinutes(range: TimeRange): number {
  return Math.round((range.end.getTime() - range.start.getTime()) / 60_000);
}

export { timeToMinutes };
