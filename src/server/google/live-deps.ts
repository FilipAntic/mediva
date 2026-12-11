import type { GoogleCalendarDeps } from "../services/google-calendar";
import { createGoogleCalendarApi } from "./calendar-api";
import type { GoogleCalendarConfig } from "./config";
import { createGoogleOAuthClient } from "./oauth-client";

/** The real Google, over the platform's fetch. Tests pass a fake instead. */
export function createLiveGoogleCalendarDeps(config: GoogleCalendarConfig): GoogleCalendarDeps {
  return {
    config,
    oauth: createGoogleOAuthClient(config, fetch),
    calendarApi: createGoogleCalendarApi(fetch),
  };
}
