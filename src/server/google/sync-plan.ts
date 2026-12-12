import type { AppointmentStatus } from "@prisma/client";
import { EVENT_INSERT_OPERATION } from "./calendar-api";
import { describeGoogleError, GoogleApiError } from "./http";
import { GoogleAuthRevokedError } from "./oauth-client";
import { TokenDecryptionError } from "./token-crypto";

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

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
/** Wait after the 1st, 2nd, … failed attempt. On Vercel Hobby the daily cron and the doctor's next change also retry. */
const RETRY_DELAYS_MS = [MINUTE_MS, 5 * MINUTE_MS, 15 * MINUTE_MS, HOUR_MS, 3 * HOUR_MS, 6 * HOUR_MS, 12 * HOUR_MS, 24 * HOUR_MS];
/** After this many failed attempts a job waits for "Pošalji ponovo" instead of retrying on its own. */
export const MAX_SYNC_ATTEMPTS = RETRY_DELAYS_MS.length;

export function retryDelayMs(failedAttempts: number): number {
  const index = Math.min(Math.max(failedAttempts, 1), RETRY_DELAYS_MS.length) - 1;
  return RETRY_DELAYS_MS[index];
}

/** Why a whole connection stopped (stored in `lastError`); the doctor must connect again. */
export const CONNECTION_ERRORS = {
  authRevoked: "auth_revoked",
  calendarMissing: "calendar_missing",
  tokenUnreadable: "token_unreadable",
} as const;
export type ConnectionErrorCode = (typeof CONNECTION_ERRORS)[keyof typeof CONNECTION_ERRORS];

const HTTP_NOT_FOUND = 404;

export type SyncFailure =
  /** The doctor must reconnect; the job keeps waiting and runs after the reconnect. */
  | { scope: "connection"; code: ConnectionErrorCode }
  /** Only this job failed; it is retried later. */
  | { scope: "job"; message: string };

export function classifySyncFailure(error: unknown): SyncFailure {
  if (error instanceof GoogleAuthRevokedError) return { scope: "connection", code: CONNECTION_ERRORS.authRevoked };
  if (error instanceof TokenDecryptionError) return { scope: "connection", code: CONNECTION_ERRORS.tokenUnreadable };
  // Inserting is only tried after the event was not found, so a 404 here means the calendar itself is gone.
  if (error instanceof GoogleApiError && error.operation === EVENT_INSERT_OPERATION && error.status === HTTP_NOT_FOUND) {
    return { scope: "connection", code: CONNECTION_ERRORS.calendarMissing };
  }
  return { scope: "job", message: describeGoogleError(error) };
}
