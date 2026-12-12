import "server-only";
import { env } from "../env";

/**
 * Whether doctors can use Google Calendar sync here. A partly configured deployment is logged and treated as
 * unavailable so that the calendar page keeps working; the connect routes and cron still fail loudly.
 */
export function isGoogleCalendarAvailable(): boolean {
  try {
    return env.googleCalendar !== null;
  } catch (error) {
    console.error(`[google-calendar] configuration error: ${(error as Error).message}`);
    return false;
  }
}
