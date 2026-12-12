import { EVENT_INSERT_OPERATION, type GoogleCalendarApi, type GoogleEventBody } from "@/server/google/calendar-api";
import { GoogleApiError } from "@/server/google/http";
import { CALENDAR_SCOPE, GoogleAuthRevokedError, type GoogleOAuthClient } from "@/server/google/oauth-client";

/**
 * In-memory Google for service tests: one signed-in account per authorization code, calendars with events,
 * and refresh tokens that can be revoked. Mirrors the behaviour the real clients expose.
 */
export class FakeGoogle {
  readonly calendars = new Map<string, { summary: string; timeZone: string; events: Map<string, GoogleEventBody> }>();
  readonly revokedRefreshTokens = new Set<string>();
  private readonly accountByCode = new Map<string, { email: string; grantedScopes: string[] }>();
  private readonly emailByToken = new Map<string, string>();
  private sequence = 0;
  /** When set, every Calendar API call fails with this error. */
  failCalendarApiWith: GoogleApiError | null = null;

  /** Registers what Google's redirect would carry for a doctor who signed in as `email`. */
  codeFor(email: string, grantedScopes: string[] = ["openid", "email", CALENDAR_SCOPE]): string {
    const code = `code-${++this.sequence}`;
    this.accountByCode.set(code, { email, grantedScopes });
    return code;
  }

  revokeEverything(): void {
    for (const token of this.emailByToken.keys()) if (token.startsWith("refresh-")) this.revokedRefreshTokens.add(token);
  }

  readonly oauth: GoogleOAuthClient = {
    exchangeCode: async (code) => {
      const account = this.accountByCode.get(code);
      if (!account) throw new GoogleApiError("token exchange", 400, "invalid_grant");
      this.accountByCode.delete(code);
      const refreshToken = `refresh-${++this.sequence}`;
      const accessToken = `access-${++this.sequence}`;
      this.emailByToken.set(refreshToken, account.email).set(accessToken, account.email);
      return { refreshToken, accessToken, grantedScopes: account.grantedScopes };
    },
    refreshAccessToken: async (refreshToken) => {
      if (this.revokedRefreshTokens.has(refreshToken) || !this.emailByToken.has(refreshToken)) throw new GoogleAuthRevokedError();
      const accessToken = `access-${++this.sequence}`;
      this.emailByToken.set(accessToken, this.emailByToken.get(refreshToken)!);
      return accessToken;
    },
    revokeToken: async (refreshToken) => {
      this.revokedRefreshTokens.add(refreshToken);
    },
    getAccountEmail: async (accessToken) => this.emailByToken.get(accessToken)!,
  };

  readonly calendarApi: GoogleCalendarApi = {
    createCalendar: async (_accessToken, summary, timeZone) => {
      this.throwIfFailing();
      const id = `cal-${++this.sequence}@group.calendar.google.com`;
      this.calendars.set(id, { summary, timeZone, events: new Map() });
      return id;
    },
    deleteCalendar: async (_accessToken, calendarId) => {
      this.throwIfFailing();
      this.calendars.delete(calendarId);
    },
    insertEvent: async (_accessToken, calendarId, event) => {
      this.throwIfFailing();
      const events = this.calendars.get(calendarId)?.events;
      // Like Google: inserting into a calendar that no longer exists is a 404 error.
      if (!events) throw new GoogleApiError(EVENT_INSERT_OPERATION, 404, "notFound");
      if (events.has(event.id)) return "already_exists";
      events.set(event.id, event);
      return "created";
    },
    replaceEvent: async (_accessToken, calendarId, event) => {
      this.throwIfFailing();
      const events = this.calendars.get(calendarId)?.events;
      if (!events?.has(event.id)) return "not_found";
      events.set(event.id, event);
      return "replaced";
    },
    deleteEvent: async (_accessToken, calendarId, eventId) => {
      this.throwIfFailing();
      return this.calendars.get(calendarId)?.events.delete(eventId) ? "deleted" : "not_found";
    },
  };

  private throwIfFailing(): void {
    if (this.failCalendarApiWith) throw this.failCalendarApiWith;
  }
}
