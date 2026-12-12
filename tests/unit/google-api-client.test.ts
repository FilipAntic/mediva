import { describe, expect, it } from "vitest";
import { createGoogleCalendarApi, type GoogleEventBody } from "@/server/google/calendar-api";
import { GoogleApiError, type FetchFunction } from "@/server/google/http";
import { buildAuthorizationUrl, CALENDAR_SCOPE, createGoogleOAuthClient, GoogleAuthRevokedError } from "@/server/google/oauth-client";

type RecordedRequest = { url: string; method: string; headers: Record<string, string>; body: string | undefined };

/** A fake fetch that records requests and answers with the given status and JSON body. */
function fakeGoogle(status: number, json: unknown = {}) {
  const requests: RecordedRequest[] = [];
  const fetchFn: FetchFunction = async (input, init) => {
    requests.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: init?.body as string | undefined,
    });
    return new Response(status === 204 ? null : JSON.stringify(json), { status });
  };
  return { fetchFn, requests };
}

function failingFetch(): FetchFunction {
  return async () => { throw new TypeError("network down"); };
}

const config = { clientId: "id.apps.googleusercontent.com", clientSecret: "secret", tokenEncryptionKey: Buffer.alloc(32) };
const calendarId = "abc123@group.calendar.google.com";
const event: GoogleEventBody = {
  id: "a1b2c3d4e5",
  summary: "Termin – Petar Petrović",
  start: { dateTime: "2026-12-14T09:00:00+01:00", timeZone: "Europe/Belgrade" },
  end: { dateTime: "2026-12-14T09:30:00+01:00", timeZone: "Europe/Belgrade" },
  status: "confirmed",
};

describe("Google OAuth client", () => {
  it("builds the sign-in link with offline access, forced consent, the calendar scope and the state", () => {
    const url = new URL(buildAuthorizationUrl(config.clientId, "https://app.mediva.rs/api/google/callback", "state-123"));
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("prompt")).toBe("consent");
    expect(url.searchParams.get("state")).toBe("state-123");
    expect(url.searchParams.get("scope")?.split(" ")).toEqual(["openid", "email", CALENDAR_SCOPE]);
  });

  it("exchanges the redirect code for tokens with a form-encoded request", async () => {
    const google = fakeGoogle(200, { access_token: "access", refresh_token: "refresh", scope: `openid ${CALENDAR_SCOPE}` });
    const tokens = await createGoogleOAuthClient(config, google.fetchFn).exchangeCode("the-code", "http://localhost:3100/api/google/callback");
    expect(tokens).toEqual({ accessToken: "access", refreshToken: "refresh", grantedScopes: ["openid", CALENDAR_SCOPE] });
    const sent = new URLSearchParams(google.requests[0].body);
    expect(google.requests[0].url).toBe("https://oauth2.googleapis.com/token");
    expect(sent.get("grant_type")).toBe("authorization_code");
    expect(sent.get("code")).toBe("the-code");
    expect(sent.get("client_id")).toBe(config.clientId);
  });

  it("fails the exchange when Google returns no refresh token", async () => {
    const google = fakeGoogle(200, { access_token: "access" });
    await expect(createGoogleOAuthClient(config, google.fetchFn).exchangeCode("c", "r")).rejects.toThrow(GoogleApiError);
  });

  it("returns a fresh access token on refresh", async () => {
    const google = fakeGoogle(200, { access_token: "fresh" });
    await expect(createGoogleOAuthClient(config, google.fetchFn).refreshAccessToken("refresh")).resolves.toBe("fresh");
    expect(new URLSearchParams(google.requests[0].body).get("grant_type")).toBe("refresh_token");
  });

  it("reports a revoked or expired refresh token as GoogleAuthRevokedError", async () => {
    const google = fakeGoogle(400, { error: "invalid_grant", error_description: "Token has been expired or revoked." });
    await expect(createGoogleOAuthClient(config, google.fetchFn).refreshAccessToken("dead")).rejects.toThrow(GoogleAuthRevokedError);
  });

  it("treats revoking an already invalid token as done", async () => {
    const google = fakeGoogle(400, { error: "invalid_token" });
    await expect(createGoogleOAuthClient(config, google.fetchFn).revokeToken("old")).resolves.toBeUndefined();
  });

  it("reads the account e-mail with the access token", async () => {
    const google = fakeGoogle(200, { sub: "1", email: "dr@example.com" });
    await expect(createGoogleOAuthClient(config, google.fetchFn).getAccountEmail("access")).resolves.toBe("dr@example.com");
    expect(google.requests[0].headers.Authorization).toBe("Bearer access");
  });
});

describe("Google Calendar API", () => {
  it("creates a calendar and returns its id", async () => {
    const google = fakeGoogle(200, { id: calendarId });
    await expect(createGoogleCalendarApi(google.fetchFn).createCalendar("access", "Mediva – Ordinacija", "Europe/Belgrade")).resolves.toBe(calendarId);
    expect(JSON.parse(google.requests[0].body ?? "")).toEqual({ summary: "Mediva – Ordinacija", timeZone: "Europe/Belgrade" });
  });

  it("encodes the calendar id in the event URL", async () => {
    const google = fakeGoogle(200, {});
    await createGoogleCalendarApi(google.fetchFn).replaceEvent("access", calendarId, event);
    expect(google.requests[0].url).toBe(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/a1b2c3d4e5`,
    );
    expect(google.requests[0].method).toBe("PUT");
  });

  it("reports insert of an existing event id as already_exists, not an error", async () => {
    const google = fakeGoogle(409, { error: { errors: [{ reason: "duplicate" }] } });
    await expect(createGoogleCalendarApi(google.fetchFn).insertEvent("access", calendarId, event)).resolves.toBe("already_exists");
  });

  it("reports replacing a missing event as not_found", async () => {
    const google = fakeGoogle(404, { error: { errors: [{ reason: "notFound" }] } });
    await expect(createGoogleCalendarApi(google.fetchFn).replaceEvent("access", calendarId, event)).resolves.toBe("not_found");
  });

  it("treats deleting an event that is already gone as not_found", async () => {
    const api = createGoogleCalendarApi(fakeGoogle(410, { error: { errors: [{ reason: "deleted" }] } }).fetchFn);
    await expect(api.deleteEvent("access", calendarId, "a1b2c3d4e5")).resolves.toBe("not_found");
    await expect(createGoogleCalendarApi(fakeGoogle(204).fetchFn).deleteEvent("access", calendarId, "x")).resolves.toBe("deleted");
  });

  it("treats deleting a calendar that is already gone as done", async () => {
    await expect(createGoogleCalendarApi(fakeGoogle(404).fetchFn).deleteCalendar("access", calendarId)).resolves.toBeUndefined();
  });
});

describe("Google API errors", () => {
  it("marks rate limits, Google outages and network failures as retryable", async () => {
    const rateLimited = createGoogleCalendarApi(fakeGoogle(403, { error: { errors: [{ reason: "rateLimitExceeded" }] } }).fetchFn);
    const outage = createGoogleCalendarApi(fakeGoogle(503).fetchFn);
    const offline = createGoogleCalendarApi(failingFetch());
    for (const api of [rateLimited, outage, offline]) {
      await expect(api.insertEvent("access", calendarId, event)).rejects.toMatchObject({ isRetryable: true });
    }
  });

  it("marks a permission problem as not retryable and keeps Google's reason", async () => {
    const api = createGoogleCalendarApi(fakeGoogle(403, { error: { errors: [{ reason: "forbidden" }] } }).fetchFn);
    await expect(api.insertEvent("access", calendarId, event)).rejects.toMatchObject({ isRetryable: false, status: 403, reason: "forbidden" });
  });

  it("never puts tokens or request data in the error message", async () => {
    const api = createGoogleCalendarApi(fakeGoogle(400, { error: { errors: [{ reason: "invalid" }] } }).fetchFn);
    const error = await api.insertEvent("secret-access-token", calendarId, event).then(
      () => { throw new Error("expected the insert to fail"); },
      (caught: Error) => caught,
    );
    expect(error).toBeInstanceOf(GoogleApiError);
    expect(error.message).not.toContain("secret-access-token");
    expect(error.message).not.toContain("Petar");
  });
});
