import { type FetchFunction, readJson, sendGoogleRequest, toGoogleApiError } from "./http";

/**
 * Google Calendar API v3, limited to what one-way sync needs: Mediva's own calendar and its events.
 * Event ids are chosen by Mediva (derived from the appointment id), which makes every write idempotent.
 */
const CALENDAR_API_URL = "https://www.googleapis.com/calendar/v3";
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const HTTP_GONE = 410;
/** Operation name of event inserts; a 404 on insert means the calendar itself is gone (see sync-plan). */
export const EVENT_INSERT_OPERATION = "event insert";

export type GoogleEventTime = { dateTime: string; timeZone: string };

export type GoogleEventBody = {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: GoogleEventTime;
  end: GoogleEventTime;
  /** Always "confirmed": replacing a previously deleted (cancelled) event brings it back. */
  status: "confirmed";
  source?: { title: string; url: string };
};

export type InsertEventResult = "created" | "already_exists";
export type ReplaceEventResult = "replaced" | "not_found";
export type DeleteEventResult = "deleted" | "not_found";

export type GoogleCalendarApi = {
  /** Creates a secondary calendar in the signed-in account; returns its id. */
  createCalendar(accessToken: string, summary: string, timeZone: string): Promise<string>;
  /** Deletes a calendar Mediva created. Already gone counts as deleted. */
  deleteCalendar(accessToken: string, calendarId: string): Promise<void>;
  insertEvent(accessToken: string, calendarId: string, event: GoogleEventBody): Promise<InsertEventResult>;
  replaceEvent(accessToken: string, calendarId: string, event: GoogleEventBody): Promise<ReplaceEventResult>;
  deleteEvent(accessToken: string, calendarId: string, eventId: string): Promise<DeleteEventResult>;
};

export function createGoogleCalendarApi(fetchFn: FetchFunction): GoogleCalendarApi {
  return {
    async createCalendar(accessToken, summary, timeZone) {
      const operation = "calendar create";
      const response = await sendGoogleRequest(fetchFn, {
        operation, url: `${CALENDAR_API_URL}/calendars`, method: "POST", accessToken, jsonBody: { summary, timeZone },
      });
      return (await readJson<{ id: string }>(operation, response)).id;
    },

    async deleteCalendar(accessToken, calendarId) {
      const operation = "calendar delete";
      const response = await sendGoogleRequest(fetchFn, { operation, url: calendarUrl(calendarId), method: "DELETE", accessToken });
      if (response.ok || isGone(response)) return;
      throw await toGoogleApiError(operation, response);
    },

    async insertEvent(accessToken, calendarId, event) {
      const operation = EVENT_INSERT_OPERATION;
      const response = await sendGoogleRequest(fetchFn, {
        operation, url: `${calendarUrl(calendarId)}/events`, method: "POST", accessToken, jsonBody: event,
      });
      if (response.ok) return "created";
      if (response.status === HTTP_CONFLICT) return "already_exists";
      throw await toGoogleApiError(operation, response);
    },

    async replaceEvent(accessToken, calendarId, event) {
      const operation = "event update";
      const response = await sendGoogleRequest(fetchFn, {
        operation, url: eventUrl(calendarId, event.id), method: "PUT", accessToken, jsonBody: event,
      });
      if (response.ok) return "replaced";
      if (response.status === HTTP_NOT_FOUND) return "not_found";
      throw await toGoogleApiError(operation, response);
    },

    async deleteEvent(accessToken, calendarId, eventId) {
      const operation = "event delete";
      const response = await sendGoogleRequest(fetchFn, { operation, url: eventUrl(calendarId, eventId), method: "DELETE", accessToken });
      if (response.ok) return "deleted";
      if (isGone(response)) return "not_found";
      throw await toGoogleApiError(operation, response);
    },
  };
}

function calendarUrl(calendarId: string): string {
  return `${CALENDAR_API_URL}/calendars/${encodeURIComponent(calendarId)}`;
}

function eventUrl(calendarId: string, eventId: string): string {
  return `${calendarUrl(calendarId)}/events/${encodeURIComponent(eventId)}`;
}

/** 404 never existed, 410 already deleted: either way the event or calendar is not there. */
function isGone(response: Response): boolean {
  return response.status === HTTP_NOT_FOUND || response.status === HTTP_GONE;
}
