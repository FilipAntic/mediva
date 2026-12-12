import type { GoogleCalendarDeps } from "../services/google-calendar";
import type { CalendarSyncDeps } from "../services/google-calendar-sync";
import { createGoogleCalendarApi } from "./calendar-api";
import type { GoogleCalendarConfig } from "./config";
import { createGoogleOAuthClient } from "./oauth-client";

/** The real Google, over the platform's fetch. Tests pass a fake instead. */
export function createLiveGoogleCalendarDeps(config: GoogleCalendarConfig): GoogleCalendarDeps {
  return {
    config,
    oauth: createGoogleOAuthClient(config, fetch),
    calendarApi: createGoogleCalendarApi(fetch),
    now: () => new Date(),
  };
}

/** Live dependencies for running sync jobs: real Google, the app's address and the real clock. */
export function createLiveCalendarSyncDeps(config: GoogleCalendarConfig, appUrl: string): CalendarSyncDeps {
  return { ...createLiveGoogleCalendarDeps(config), appUrl };
}
