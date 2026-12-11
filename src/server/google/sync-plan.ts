import type { AppointmentStatus } from "@prisma/client";

/**
 * Sync decisions, kept pure. A sync job means "make appointment X's event in calendar C match Mediva";
 * these functions decide which calendars get a job and, when the job runs, what it does.
 */

/** Cancelled and no-show appointments leave the doctor's calendar; everything else (also completed) stays. */
const STATUSES_HIDDEN_FROM_GOOGLE: ReadonlySet<AppointmentStatus> = new Set<AppointmentStatus>(["cancelled", "no_show"]);

export type EventAction = "upsert" | "remove";

export type AppointmentOwnership = {
  status: AppointmentStatus;
  /** The membership (login) of the appointment's doctor; null when that doctor has no login. */
  providerMembershipId: string | null;
};

export function isShownInGoogleCalendar(status: AppointmentStatus): boolean {
  return !STATUSES_HIDDEN_FROM_GOOGLE.has(status);
}

/**
 * Doctors (providers) whose calendars must be brought up to date after an appointment was created
 * (`before` null) or changed. Moving it to another doctor touches both calendars: the new doctor
 * gets the event, the old doctor's job finds it no longer theirs and removes it.
 */
export function providersToSync(before: { providerId: string } | null, after: { providerId: string }): string[] {
  if (!before || before.providerId === after.providerId) return [after.providerId];
  return [after.providerId, before.providerId];
}

/**
 * What a job does in the calendar of the doctor with `connectionMembershipId`, judged on the appointment's
 * current state (null: it no longer exists). Running it twice gives the same result.
 */
export function decideEventAction(appointment: AppointmentOwnership | null, connectionMembershipId: string): EventAction {
  if (!appointment || !isShownInGoogleCalendar(appointment.status)) return "remove";
  return appointment.providerMembershipId === connectionMembershipId ? "upsert" : "remove";
}
