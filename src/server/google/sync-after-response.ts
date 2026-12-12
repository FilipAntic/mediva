import "server-only";
import { after } from "next/server";
import { env } from "../env";
import { syncAppointmentCalendars } from "../services/google-calendar-sync";
import { describeGoogleError } from "./http";
import { createLiveCalendarSyncDeps } from "./live-deps";

/**
 * After a booking change has been answered, sends it to the doctors' Google Calendars in the background.
 * Never affects the booking: configuration problems and Google failures are only logged; the queued jobs stay
 * and are retried on the doctor's next change or by the daily cron.
 */
export function syncAppointmentCalendarsAfterResponse(tenantId: string, appointmentId: string): void {
  after(async () => {
    try {
      const config = env.googleCalendar;
      if (!config) return;
      await syncAppointmentCalendars(createLiveCalendarSyncDeps(config, env.appUrl), tenantId, appointmentId);
    } catch (error) {
      console.error(`[google-calendar] sync after booking failed: ${describeGoogleError(error)} (tenant ${tenantId})`);
    }
  });
}
