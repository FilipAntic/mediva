import { describe, expect, it } from "vitest";
import type { AppointmentStatus } from "@prisma/client";
import { GoogleApiError } from "@/server/google/http";
import { GoogleAuthRevokedError } from "@/server/google/oauth-client";
import {
  classifySyncFailure, CONNECTION_ERRORS, decideEventAction, isShownInGoogleCalendar, MAX_SYNC_ATTEMPTS, providersToSync, retryDelayMs,
} from "@/server/google/sync-plan";
import { TokenDecryptionError } from "@/server/google/token-crypto";

const doctorA = "11111111-1111-4111-8111-111111111111";
const doctorB = "22222222-2222-4222-8222-222222222222";
const membershipA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const membershipB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("which appointments appear in Google Calendar", () => {
  it.each<AppointmentStatus>(["scheduled", "confirmed", "arrived", "in_progress", "completed"])("shows a %s appointment", (status) => {
    expect(isShownInGoogleCalendar(status)).toBe(true);
  });

  it.each<AppointmentStatus>(["cancelled", "no_show"])("removes a %s appointment", (status) => {
    expect(isShownInGoogleCalendar(status)).toBe(false);
  });
});

describe("which doctors' calendars a change touches", () => {
  it("touches the doctor's calendar for a new appointment", () => {
    expect(providersToSync(null, { providerId: doctorA })).toEqual([doctorA]);
  });

  it("touches only the same doctor's calendar when the doctor stays", () => {
    expect(providersToSync({ providerId: doctorA }, { providerId: doctorA })).toEqual([doctorA]);
  });

  it("touches the old and the new doctor's calendar when the appointment moves to another doctor", () => {
    expect(providersToSync({ providerId: doctorA }, { providerId: doctorB })).toEqual([doctorB, doctorA]);
  });
});

describe("what the job does in one calendar", () => {
  const ownedByA = { status: "scheduled" as AppointmentStatus, providerMembershipId: membershipA };

  it("creates or updates the event when the appointment is active and belongs to this calendar's doctor", () => {
    expect(decideEventAction(ownedByA, membershipA)).toBe("upsert");
  });

  it("removes the event when the appointment is cancelled or a no-show", () => {
    expect(decideEventAction({ ...ownedByA, status: "cancelled" }, membershipA)).toBe("remove");
    expect(decideEventAction({ ...ownedByA, status: "no_show" }, membershipA)).toBe("remove");
  });

  it("removes the event from the old doctor's calendar after the appointment moved to another doctor", () => {
    expect(decideEventAction(ownedByA, membershipB)).toBe("remove");
  });

  it("removes the event when the appointment's doctor has no login (no membership)", () => {
    expect(decideEventAction({ ...ownedByA, providerMembershipId: null }, membershipA)).toBe("remove");
  });

  it("removes the event when the appointment no longer exists", () => {
    expect(decideEventAction(null, membershipA)).toBe("remove");
  });
});

describe("retry timing", () => {
  it("waits longer after each failure", () => {
    expect(retryDelayMs(1)).toBe(60_000);
    expect(retryDelayMs(2)).toBe(5 * 60_000);
    for (let attempt = 2; attempt <= MAX_SYNC_ATTEMPTS; attempt++) expect(retryDelayMs(attempt)).toBeGreaterThan(retryDelayMs(attempt - 1));
  });

  it("never waits more than a day and treats nonsense input as the first failure", () => {
    expect(retryDelayMs(MAX_SYNC_ATTEMPTS + 5)).toBe(24 * 60 * 60_000);
    expect(retryDelayMs(0)).toBe(60_000);
  });
});

describe("what a sync failure means", () => {
  it("stops the whole connection when Google access is revoked or the token cannot be read", () => {
    expect(classifySyncFailure(new GoogleAuthRevokedError())).toEqual({ scope: "connection", code: CONNECTION_ERRORS.authRevoked });
    expect(classifySyncFailure(new TokenDecryptionError("x"))).toEqual({ scope: "connection", code: CONNECTION_ERRORS.tokenUnreadable });
  });

  it("stops the connection when the doctor deleted the Mediva calendar (insert finds no calendar)", () => {
    const error = new GoogleApiError("event insert", 404, "notFound");
    expect(classifySyncFailure(error)).toEqual({ scope: "connection", code: CONNECTION_ERRORS.calendarMissing });
  });

  it("retries only the job for outages, rate limits and other Google errors", () => {
    expect(classifySyncFailure(new GoogleApiError("event update", 503, null))).toEqual({ scope: "job", message: "GoogleApiError event update HTTP 503" });
    expect(classifySyncFailure(new GoogleApiError("event insert", 403, "rateLimitExceeded")).scope).toBe("job");
    expect(classifySyncFailure(new Error("db down"))).toEqual({ scope: "job", message: "Error" });
  });
});
