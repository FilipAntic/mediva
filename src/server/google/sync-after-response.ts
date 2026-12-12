import "server-only";
import { after } from "next/server";
import { env } from "../env";
import {
  processCalendarSyncJobsWithinBudget,
  syncAppointmentCalendars,
  type CalendarSyncDeps,
} from "../services/google-calendar-sync";
import { describeGoogleError } from "./http";
import { createLiveCalendarSyncDeps } from "./live-deps";

/**
 * Background Google Calendar sync after a response has been sent. Never affects the request: configuration
 * problems and Google failures are only logged; queued jobs stay and are retried on the doctor's next change
 * or by the daily cron.
 */
function runAfterResponse(label: string, tenantId: string, work: (deps: CalendarSyncDeps) => Promise<unknown>): void {
  after(async () => {
    try {
      const config = env.googleCalendar;
      if (!config) return;
      await work(createLiveCalendarSyncDeps(config, env.appUrl));
    } catch (error) {
      console.error(`[google-calendar] ${label} failed: ${describeGoogleError(error)} (tenant ${tenantId})`);
    }
  });
}

/** After a booking change: sends it to the affected doctors' calendars. */
export function syncAppointmentCalendarsAfterResponse(tenantId: string, appointmentId: string): void {
  runAfterResponse("sync after booking", tenantId, (deps) => syncAppointmentCalendars(deps, tenantId, appointmentId));
}

/** After a (re)connect: sends the doctor's upcoming appointments, batch after batch within the time budget. */
export function syncConnectionAfterResponse(tenantId: string, connectionId: string): void {
  runAfterResponse("initial sync after connect", tenantId, (deps) =>
    processCalendarSyncJobsWithinBudget(deps, { connectionIds: [connectionId] }));
}
