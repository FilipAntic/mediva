import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { GoogleApiError } from "@/server/google/http";
import { decryptToken } from "@/server/google/token-crypto";
import {
  assertGoogleConnectAllowed,
  completeGoogleConnect,
  disconnectGoogleCalendar,
  getGoogleCalendarStatus,
  retryGoogleCalendarSync,
  type GoogleCalendarDeps,
} from "@/server/services/google-calendar";
import { FakeGoogle } from "../fakes/google";
import { createTestClinic, type TestClinic } from "../helpers";

const redirectUri = "http://localhost:3100/api/google/callback";
const config = { clientId: "id.apps.googleusercontent.com", clientSecret: "secret", tokenEncryptionKey: Buffer.alloc(32, 3) };
const NOW = new Date("2031-03-01T10:00:00.000Z");

function setup() {
  const google = new FakeGoogle();
  const deps: GoogleCalendarDeps = { config, oauth: google.oauth, calendarApi: google.calendarApi, now: () => NOW };
  return { google, deps };
}

async function connectionOf(clinic: TestClinic, membershipId: string) {
  return tenantDb(clinic.tenantId).googleCalendarConnection.findFirst({ where: { membershipId } });
}

describe("connecting Google Calendar", () => {
  let clinic: TestClinic;
  beforeAll(async () => { clinic = await createTestClinic("Google ordinacija"); });

  it("lets a doctor start the connect, and refuses staff without appointments and support sessions", async () => {
    await expect(assertGoogleConnectAllowed(clinic.dentist)).resolves.toBeUndefined();
    await expect(assertGoogleConnectAllowed(clinic.receptionist)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const supportCtx = { ...clinic.dentist, support: { expiresAt: new Date(), reason: null } };
    await expect(assertGoogleConnectAllowed(supportCtx)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("creates the Mediva calendar and stores only the encrypted refresh token", async () => {
    const { google, deps } = setup();
    const result = await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dr@example.com"), redirectUri });

    expect(result).toEqual({ googleAccountEmail: "dr@example.com", connectionId: expect.any(String) });
    const connection = await connectionOf(clinic, clinic.dentist.membershipId);
    expect(connection).toMatchObject({ googleAccountEmail: "dr@example.com", status: "active" });
    expect(connection!.encryptedRefreshToken).not.toContain("refresh-");
    expect(decryptToken(connection!.encryptedRefreshToken, config.tokenEncryptionKey)).toMatch(/^refresh-/);
    const calendar = google.calendars.get(connection!.googleCalendarId);
    expect(calendar).toEqual(expect.objectContaining({ summary: "Mediva – Google ordinacija", timeZone: "Europe/Belgrade" }));
  });

  it("records the connect in the clinic's audit log", async () => {
    const { google, deps } = setup();
    await completeGoogleConnect(clinic.owner, deps, { code: google.codeFor("owner@example.com"), redirectUri });
    const entry = await prisma.auditLog.findFirst({
      where: { tenantId: clinic.tenantId, actorUserId: clinic.owner.userId, action: "google_calendar.connected" },
    });
    expect(entry).not.toBeNull();
  });

  it("refuses the connect when the doctor unticked calendar access on Google's consent screen", async () => {
    const { google, deps } = setup();
    const otherClinic = await createTestClinic();
    const code = google.codeFor("dr@example.com", ["openid", "email"]);
    await expect(completeGoogleConnect(otherClinic.dentist, deps, { code, redirectUri })).rejects.toMatchObject({ code: "VALIDATION" });
    expect(await connectionOf(otherClinic, otherClinic.dentist.membershipId)).toBeNull();
    expect(google.calendars.size).toBe(0);
  });

  it("refuses the connect for staff without appointments", async () => {
    const { google, deps } = setup();
    const code = google.codeFor("reception@example.com");
    await expect(completeGoogleConnect(clinic.receptionist, deps, { code, redirectUri })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("reconnecting Google Calendar", () => {
  it("reuses the existing Mediva calendar when the same Google account reconnects", async () => {
    const clinic = await createTestClinic();
    const { google, deps } = setup();
    await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dr@example.com"), redirectUri });
    const first = await connectionOf(clinic, clinic.dentist.membershipId);
    await tenantDb(clinic.tenantId).googleCalendarConnection.update({
      where: { id: first!.id }, data: { status: "reconnect_required", lastError: "invalid_grant" },
    });

    await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dr@example.com"), redirectUri });

    const second = await connectionOf(clinic, clinic.dentist.membershipId);
    expect(second).toMatchObject({ id: first!.id, googleCalendarId: first!.googleCalendarId, status: "active", lastError: null });
    expect(second!.encryptedRefreshToken).not.toBe(first!.encryptedRefreshToken);
    expect(google.calendars.size).toBe(1);
  });

  it("creates a new calendar when a different Google account connects", async () => {
    const clinic = await createTestClinic();
    const { google, deps } = setup();
    await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("old@example.com"), redirectUri });
    await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("new@example.com"), redirectUri });

    const connection = await connectionOf(clinic, clinic.dentist.membershipId);
    expect(connection?.googleAccountEmail).toBe("new@example.com");
    expect(google.calendars.size).toBe(2);
  });
});

describe("disconnecting Google Calendar", () => {
  it("deletes Mediva's calendar in Google, revokes access and forgets the connection", async () => {
    const clinic = await createTestClinic();
    const { google, deps } = setup();
    await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dr@example.com"), redirectUri });
    const connection = await connectionOf(clinic, clinic.dentist.membershipId);
    const refreshToken = decryptToken(connection!.encryptedRefreshToken, config.tokenEncryptionKey);

    await disconnectGoogleCalendar(clinic.dentist, deps);

    expect(await connectionOf(clinic, clinic.dentist.membershipId)).toBeNull();
    expect(google.calendars.has(connection!.googleCalendarId)).toBe(false);
    expect(google.revokedRefreshTokens.has(refreshToken)).toBe(true);
    const entry = await prisma.auditLog.findFirst({ where: { tenantId: clinic.tenantId, action: "google_calendar.disconnected" } });
    expect(entry?.entityId).toBe(connection!.id);
  });

  it("still disconnects in Mediva when the doctor already revoked access in Google", async () => {
    const clinic = await createTestClinic();
    const { google, deps } = setup();
    await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dr@example.com"), redirectUri });
    google.revokeEverything();

    await disconnectGoogleCalendar(clinic.dentist, deps);

    expect(await connectionOf(clinic, clinic.dentist.membershipId)).toBeNull();
  });

  it("still disconnects in Mediva when Google is unavailable", async () => {
    const clinic = await createTestClinic();
    const { google, deps } = setup();
    await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dr@example.com"), redirectUri });
    google.failCalendarApiWith = new GoogleApiError("calendar delete", 503, null);

    await disconnectGoogleCalendar(clinic.dentist, deps);

    expect(await connectionOf(clinic, clinic.dentist.membershipId)).toBeNull();
  });

  it("does nothing when the doctor is not connected", async () => {
    const clinic = await createTestClinic();
    const { deps } = setup();
    await expect(disconnectGoogleCalendar(clinic.dentist, deps)).resolves.toBeUndefined();
  });

  it("leaves other doctors' connections alone", async () => {
    const clinic = await createTestClinic();
    const { google, deps } = setup();
    await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dr@example.com"), redirectUri });
    await completeGoogleConnect(clinic.owner, deps, { code: google.codeFor("owner@example.com"), redirectUri });

    await disconnectGoogleCalendar(clinic.dentist, deps);

    expect(await connectionOf(clinic, clinic.owner.membershipId)).not.toBeNull();
  });
});

describe("reconnecting after the doctor deleted the Mediva calendar", () => {
  it("creates a new calendar instead of reusing the deleted one", async () => {
    const clinic = await createTestClinic();
    const { google, deps } = setup();
    await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dr@example.com"), redirectUri });
    const first = await connectionOf(clinic, clinic.dentist.membershipId);
    google.calendars.delete(first!.googleCalendarId);
    await tenantDb(clinic.tenantId).googleCalendarConnection.update({
      where: { id: first!.id }, data: { status: "reconnect_required", lastError: "calendar_missing" },
    });

    await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dr@example.com"), redirectUri });

    const second = await connectionOf(clinic, clinic.dentist.membershipId);
    expect(second!.googleCalendarId).not.toBe(first!.googleCalendarId);
    expect(google.calendars.has(second!.googleCalendarId)).toBe(true);
  });
});

describe("Google Calendar status for the calendar page", () => {
  it("shows nothing to staff without appointments of their own", async () => {
    const clinic = await createTestClinic();
    expect(await getGoogleCalendarStatus(clinic.receptionist)).toBeNull();
  });

  it("offers the connect to a doctor who is not connected", async () => {
    const clinic = await createTestClinic();
    expect(await getGoogleCalendarStatus(clinic.dentist)).toEqual({ kind: "not_connected" });
  });

  it("shows the account, the waiting appointments and how many of them failed", async () => {
    const clinic = await createTestClinic();
    const { google, deps } = setup();
    const { connectionId } = await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dr@example.com"), redirectUri });
    const patient = await tenantDb(clinic.tenantId).patient.create({ data: { tenantId: clinic.tenantId, patientNumber: 9001, firstName: "A", lastName: "B", searchName: "a b" } });
    const db = tenantDb(clinic.tenantId);
    for (const [hour, attempts] of [[9, 0], [10, 2]] as const) {
      const appointment = await db.appointment.create({ data: {
        tenantId: clinic.tenantId, patientId: patient.id, providerId: clinic.provider2Id, locationId: clinic.locationId,
        startsAt: new Date(Date.UTC(2031, 2, 3, hour)), endsAt: new Date(Date.UTC(2031, 2, 3, hour, 30)),
      } });
      await db.calendarSyncJob.create({ data: { tenantId: clinic.tenantId, connectionId, appointmentId: appointment.id, attempts } });
    }

    expect(await getGoogleCalendarStatus(clinic.dentist)).toMatchObject({
      kind: "connected", googleAccountEmail: "dr@example.com", status: "active", pendingCount: 2, failedCount: 1,
    });
  });
});

describe("resending waiting appointments (Pošalji ponovo)", () => {
  it("makes all of the doctor's waiting jobs due again, also those that gave up", async () => {
    const clinic = await createTestClinic();
    const { google, deps } = setup();
    const { connectionId } = await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dr@example.com"), redirectUri });
    const db = tenantDb(clinic.tenantId);
    const patient = await db.patient.create({ data: { tenantId: clinic.tenantId, patientNumber: 9002, firstName: "C", lastName: "D", searchName: "c d" } });
    const appointment = await db.appointment.create({ data: {
      tenantId: clinic.tenantId, patientId: patient.id, providerId: clinic.provider2Id, locationId: clinic.locationId,
      startsAt: new Date(Date.UTC(2031, 2, 3, 9)), endsAt: new Date(Date.UTC(2031, 2, 3, 9, 30)),
    } });
    await db.calendarSyncJob.create({ data: {
      tenantId: clinic.tenantId, connectionId, appointmentId: appointment.id, attempts: 8, lastError: "x", nextAttemptAt: new Date(Date.UTC(2031, 5, 1)),
    } });

    expect(await retryGoogleCalendarSync(clinic.dentist, NOW)).toBe(connectionId);

    expect(await db.calendarSyncJob.findFirst({ where: { connectionId } })).toMatchObject({ attempts: 0, lastError: null, nextAttemptAt: NOW });
  });

  it("does nothing while the doctor must reconnect, or is not connected", async () => {
    const clinic = await createTestClinic();
    const { google, deps } = setup();
    expect(await retryGoogleCalendarSync(clinic.dentist, NOW)).toBeNull();
    const { connectionId } = await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dr@example.com"), redirectUri });
    await tenantDb(clinic.tenantId).googleCalendarConnection.update({ where: { id: connectionId }, data: { status: "reconnect_required" } });
    expect(await retryGoogleCalendarSync(clinic.dentist, NOW)).toBeNull();
  });
});
