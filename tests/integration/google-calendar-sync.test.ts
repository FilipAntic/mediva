import { beforeAll, describe, expect, it } from "vitest";
import { tenantDb } from "@/server/db/tenant-db";
import { googleEventIdFor } from "@/server/google/event-mapping";
import { GoogleApiError } from "@/server/google/http";
import { MAX_SYNC_ATTEMPTS } from "@/server/google/sync-plan";
import { createPatient } from "@/server/services/patients";
import { changeAppointmentStatus, createAppointment, updateAppointment } from "@/server/services/scheduling/appointments";
import { completeGoogleConnect } from "@/server/services/google-calendar";
import {
  processCalendarSyncJobs, processCalendarSyncJobsWithinBudget, syncAppointmentCalendars, type CalendarSyncDeps,
} from "@/server/services/google-calendar-sync";
import { FakeGoogle } from "../fakes/google";
import { createTestClinic, patientInput, type TestClinic } from "../helpers";

const config = { clientId: "id.apps.googleusercontent.com", clientSecret: "secret", tokenEncryptionKey: Buffer.alloc(32, 5) };
const NOW = new Date("2031-03-01T10:00:00.000Z");
const MINUTE_MS = 60_000;
// 2031-03-03 is a Monday (working hours 08:00–20:00 by default).
const DAY = "2031-03-03";

/** C.provider2Id is the "dentist" user's provider; C.providerId belongs to the owner. */
async function connectedClinic() {
  const clinic = await createTestClinic("Sync ordinacija");
  const google = new FakeGoogle();
  const deps: CalendarSyncDeps = { config, oauth: google.oauth, calendarApi: google.calendarApi, appUrl: "https://app.mediva.rs", now: () => NOW };
  await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dentist@example.com"), redirectUri: "r" });
  await completeGoogleConnect(clinic.owner, deps, { code: google.codeFor("owner@example.com"), redirectUri: "r" });
  const patientId = (await createPatient(clinic.owner, patientInput({ firstName: "Petar", lastName: "Petrović" }))).id;
  return { clinic, google, deps, patientId };
}

async function connectionFor(clinic: TestClinic, membershipId: string) {
  return tenantDb(clinic.tenantId).googleCalendarConnection.findFirstOrThrow({ where: { membershipId } });
}

async function queueJob(clinic: TestClinic, connectionId: string, appointmentId: string, nextAttemptAt = NOW) {
  return tenantDb(clinic.tenantId).calendarSyncJob.upsert({
    where: { tenantId_connectionId_appointmentId: { tenantId: clinic.tenantId, connectionId, appointmentId } },
    create: { tenantId: clinic.tenantId, connectionId, appointmentId, nextAttemptAt },
    update: { attempts: 0, nextAttemptAt, lastError: null },
  });
}

async function pendingJobs(clinic: TestClinic) {
  return tenantDb(clinic.tenantId).calendarSyncJob.findMany();
}

function eventsIn(google: FakeGoogle, calendarId: string) {
  return google.calendars.get(calendarId)?.events ?? new Map();
}

describe("syncing an appointment to the doctor's calendar", () => {
  let setup: Awaited<ReturnType<typeof connectedClinic>>;
  beforeAll(async () => { setup = await connectedClinic(); });

  it("creates the event with the patient's name and removes the finished job", async () => {
    const { clinic, google, deps, patientId } = setup;
    const { appointment } = await createAppointment(clinic.receptionist, { patientId, providerId: clinic.provider2Id, date: DAY, startTime: "09:00", durationMin: 30 });
    const connection = await connectionFor(clinic, clinic.dentist.membershipId);
    await queueJob(clinic, connection.id, appointment.id);

    const result = await processCalendarSyncJobs(deps, { connectionIds: [connection.id] });

    expect(result).toEqual({ synced: 1, failed: 0 });
    const event = eventsIn(google, connection.googleCalendarId).get(googleEventIdFor(appointment.id));
    expect(event?.summary).toBe("Termin – Petar Petrović");
    expect(event?.start.dateTime).toBe(appointment.startsAt.toISOString());
    expect(await pendingJobs(clinic)).toEqual([]);
    expect((await connectionFor(clinic, clinic.dentist.membershipId)).lastSyncedAt).toEqual(NOW);
  });

  it("updates the same event after a change instead of creating a second one", async () => {
    const { clinic, google, deps, patientId } = setup;
    const { appointment } = await createAppointment(clinic.receptionist, { patientId, providerId: clinic.provider2Id, date: DAY, startTime: "11:00", durationMin: 30 });
    const connection = await connectionFor(clinic, clinic.dentist.membershipId);
    await queueJob(clinic, connection.id, appointment.id);
    await processCalendarSyncJobs(deps, { connectionIds: [connection.id] });
    const eventsBefore = eventsIn(google, connection.googleCalendarId).size;

    await updateAppointment(clinic.receptionist, appointment.id, { patientId, providerId: clinic.provider2Id, date: DAY, startTime: "12:00", durationMin: 30 });
    await queueJob(clinic, connection.id, appointment.id);
    await processCalendarSyncJobs(deps, { connectionIds: [connection.id] });

    const events = eventsIn(google, connection.googleCalendarId);
    expect(events.size).toBe(eventsBefore);
    const moved = await tenantDb(clinic.tenantId).appointment.findFirstOrThrow({ where: { id: appointment.id } });
    expect(events.get(googleEventIdFor(appointment.id))?.start.dateTime).toBe(moved.startsAt.toISOString());
  });

  it("removes the event when the appointment is cancelled", async () => {
    const { clinic, google, deps, patientId } = setup;
    const { appointment } = await createAppointment(clinic.receptionist, { patientId, providerId: clinic.provider2Id, date: DAY, startTime: "14:00", durationMin: 30 });
    const connection = await connectionFor(clinic, clinic.dentist.membershipId);
    await queueJob(clinic, connection.id, appointment.id);
    await processCalendarSyncJobs(deps, { connectionIds: [connection.id] });

    await changeAppointmentStatus(clinic.receptionist, appointment.id, { status: "cancelled", reason: "Pacijent otkazao" });
    await queueJob(clinic, connection.id, appointment.id);
    await processCalendarSyncJobs(deps, { connectionIds: [connection.id] });

    expect(eventsIn(google, connection.googleCalendarId).has(googleEventIdFor(appointment.id))).toBe(false);
  });

  it("moves the event to the new doctor's calendar when the appointment changes doctor", async () => {
    const { clinic, google, deps, patientId } = setup;
    const { appointment } = await createAppointment(clinic.receptionist, { patientId, providerId: clinic.provider2Id, date: DAY, startTime: "16:00", durationMin: 30 });
    const dentistConnection = await connectionFor(clinic, clinic.dentist.membershipId);
    const ownerConnection = await connectionFor(clinic, clinic.owner.membershipId);
    await queueJob(clinic, dentistConnection.id, appointment.id);
    await processCalendarSyncJobs(deps, { connectionIds: [dentistConnection.id] });

    await updateAppointment(clinic.receptionist, appointment.id, { patientId, providerId: clinic.providerId, date: DAY, startTime: "16:00", durationMin: 30 });
    await queueJob(clinic, ownerConnection.id, appointment.id);
    await queueJob(clinic, dentistConnection.id, appointment.id);
    await processCalendarSyncJobs(deps, { connectionIds: [ownerConnection.id, dentistConnection.id] });

    const eventId = googleEventIdFor(appointment.id);
    expect(eventsIn(google, dentistConnection.googleCalendarId).has(eventId)).toBe(false);
    expect(eventsIn(google, ownerConnection.googleCalendarId).has(eventId)).toBe(true);
  });
});

describe("when syncing fails", () => {
  async function bookedAndQueued() {
    const setup = await connectedClinic();
    const { clinic, patientId } = setup;
    const { appointment } = await createAppointment(clinic.receptionist, { patientId, providerId: clinic.provider2Id, date: DAY, startTime: "09:00", durationMin: 30 });
    const connection = await connectionFor(clinic, clinic.dentist.membershipId);
    await queueJob(clinic, connection.id, appointment.id);
    return { ...setup, appointment, connection };
  }

  it("keeps the job and retries it later when Google is unavailable", async () => {
    const { clinic, google, deps, connection } = await bookedAndQueued();
    google.failCalendarApiWith = new GoogleApiError("event update", 503, null);

    expect(await processCalendarSyncJobs(deps, { connectionIds: [connection.id] })).toEqual({ synced: 0, failed: 1 });

    const [job] = await pendingJobs(clinic);
    expect(job).toMatchObject({ attempts: 1, lastError: "GoogleApiError event update HTTP 503" });
    expect(job.nextAttemptAt).toEqual(new Date(NOW.getTime() + MINUTE_MS));
    expect((await connectionFor(clinic, clinic.dentist.membershipId)).status).toBe("active");
  });

  it("does not run a job before its retry time, but does on the doctor's next change", async () => {
    const { clinic, google, deps, connection, appointment } = await bookedAndQueued();
    google.failCalendarApiWith = new GoogleApiError("event update", 503, null);
    await processCalendarSyncJobs(deps, { connectionIds: [connection.id] });
    google.failCalendarApiWith = null;

    await processCalendarSyncJobs(deps); // all clinics' due jobs: this one is not due yet
    expect(eventsIn(google, connection.googleCalendarId).has(googleEventIdFor(appointment.id))).toBe(false);
    expect(await pendingJobs(clinic)).toHaveLength(1);

    expect(await processCalendarSyncJobs(deps, { connectionIds: [connection.id] })).toEqual({ synced: 1, failed: 0 });
    expect(eventsIn(google, connection.googleCalendarId).has(googleEventIdFor(appointment.id))).toBe(true);
    expect(await pendingJobs(clinic)).toEqual([]);
  });

  it("runs a waiting job once its retry time has come", async () => {
    const { clinic, deps, connection, appointment } = await bookedAndQueued();
    await queueJob(clinic, connection.id, appointment.id, new Date(NOW.getTime() - MINUTE_MS));
    expect((await processCalendarSyncJobs(deps)).synced).toBeGreaterThanOrEqual(1);
    expect(await pendingJobs(clinic)).toEqual([]);
  });

  it("gives up after the maximum number of attempts", async () => {
    const { clinic, deps, connection } = await bookedAndQueued();
    await tenantDb(clinic.tenantId).calendarSyncJob.updateMany({ data: { attempts: MAX_SYNC_ATTEMPTS } });
    expect(await processCalendarSyncJobs(deps, { connectionIds: [connection.id] })).toEqual({ synced: 0, failed: 0 });
    expect(await pendingJobs(clinic)).toHaveLength(1);
  });

  it("asks the doctor to reconnect when Google access was revoked, and keeps the job for afterwards", async () => {
    const { clinic, google, deps, connection } = await bookedAndQueued();
    google.revokeEverything();

    await processCalendarSyncJobs(deps, { connectionIds: [connection.id] });

    expect(await connectionFor(clinic, clinic.dentist.membershipId)).toMatchObject({ status: "reconnect_required", lastError: "auth_revoked" });
    expect((await pendingJobs(clinic))[0]).toMatchObject({ attempts: 0 });
    expect(await processCalendarSyncJobs(deps, { connectionIds: [connection.id] })).toEqual({ synced: 0, failed: 0 });
  });

  it("asks the doctor to reconnect when they deleted the Mediva calendar", async () => {
    const { clinic, google, deps, connection } = await bookedAndQueued();
    google.calendars.delete(connection.googleCalendarId);

    await processCalendarSyncJobs(deps, { connectionIds: [connection.id] });

    expect(await connectionFor(clinic, clinic.dentist.membershipId)).toMatchObject({ status: "reconnect_required", lastError: "calendar_missing" });
  });

  it("keeps a job that was queued again while it was running", async () => {
    const { clinic, google, deps, connection, appointment } = await bookedAndQueued();
    const insertEvent = google.calendarApi.insertEvent;
    google.calendarApi.insertEvent = async (...args) => {
      await tenantDb(clinic.tenantId).calendarSyncJob.updateMany({ data: { nextAttemptAt: NOW } }); // a new change arrives
      return insertEvent(...args);
    };

    await processCalendarSyncJobs(deps, { connectionIds: [connection.id] });

    const jobs = await pendingJobs(clinic);
    expect(jobs.map((job) => job.appointmentId)).toEqual([appointment.id]);
  });
});

describe("booking changes queue sync jobs", () => {
  /** Only the dentist is connected; the owner (C.providerId) is not. */
  async function clinicWithConnectedDentist() {
    const clinic = await createTestClinic();
    const google = new FakeGoogle();
    const deps: CalendarSyncDeps = { config, oauth: google.oauth, calendarApi: google.calendarApi, appUrl: "https://app.mediva.rs", now: () => NOW };
    await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dentist@example.com"), redirectUri: "r" });
    const patientId = (await createPatient(clinic.owner, patientInput({ firstName: "Ana", lastName: "Jović" }))).id;
    const dentistConnection = await connectionFor(clinic, clinic.dentist.membershipId);
    const book = (providerId: string, startTime: string) =>
      createAppointment(clinic.receptionist, { patientId, providerId, date: DAY, startTime, durationMin: 30 });
    return { clinic, google, deps, patientId, dentistConnection, book };
  }

  it("queues a job for the connected doctor when an appointment is booked", async () => {
    const { clinic, dentistConnection, book } = await clinicWithConnectedDentist();
    const { appointment } = await book(clinic.provider2Id, "09:00");
    expect(await pendingJobs(clinic)).toEqual([expect.objectContaining({ appointmentId: appointment.id, connectionId: dentistConnection.id })]);
  });

  it("queues nothing for a doctor who has not connected Google Calendar", async () => {
    const { clinic, book } = await clinicWithConnectedDentist();
    await book(clinic.providerId, "09:00");
    expect(await pendingJobs(clinic)).toEqual([]);
  });

  it("queues the old doctor's calendar when an appointment moves away from them", async () => {
    const { clinic, patientId, dentistConnection, book } = await clinicWithConnectedDentist();
    const { appointment } = await book(clinic.provider2Id, "10:00");
    await tenantDb(clinic.tenantId).calendarSyncJob.deleteMany({});

    await updateAppointment(clinic.receptionist, appointment.id, { patientId, providerId: clinic.providerId, date: DAY, startTime: "10:00", durationMin: 30 });

    expect(await pendingJobs(clinic)).toEqual([expect.objectContaining({ connectionId: dentistConnection.id })]);
  });

  it("re-arms a failed job when the appointment's status changes", async () => {
    const { clinic, book } = await clinicWithConnectedDentist();
    const { appointment } = await book(clinic.provider2Id, "11:00");
    await tenantDb(clinic.tenantId).calendarSyncJob.updateMany({
      data: { attempts: 3, lastError: "GoogleApiError event update HTTP 503", nextAttemptAt: new Date(NOW.getTime() + 60 * MINUTE_MS) },
    });

    await changeAppointmentStatus(clinic.receptionist, appointment.id, { status: "confirmed" });

    expect((await pendingJobs(clinic))[0]).toMatchObject({ attempts: 0, lastError: null });
  });

  it("puts a newly booked appointment into the doctor's Google Calendar", async () => {
    const { clinic, google, deps, dentistConnection, book } = await clinicWithConnectedDentist();
    const { appointment } = await book(clinic.provider2Id, "13:00");

    expect(await syncAppointmentCalendars(deps, clinic.tenantId, appointment.id)).toEqual({ synced: 1, failed: 0 });

    expect(eventsIn(google, dentistConnection.googleCalendarId).get(googleEventIdFor(appointment.id))?.summary).toBe("Termin – Ana Jović");
    expect(await pendingJobs(clinic)).toEqual([]);
  });
});

describe("initial sync after connecting", () => {
  /** Books appointments first, then connects the dentist (C.provider2Id) at NOW = 2031-03-01 10:00 UTC. */
  async function bookThenConnect() {
    const clinic = await createTestClinic();
    const google = new FakeGoogle();
    const deps: CalendarSyncDeps = { config, oauth: google.oauth, calendarApi: google.calendarApi, appUrl: "https://app.mediva.rs", now: () => NOW };
    const patientId = (await createPatient(clinic.owner, patientInput({ firstName: "Mila", lastName: "Ilić" }))).id;
    const book = async (providerId: string, date: string, startTime = "09:00") =>
      (await createAppointment(clinic.receptionist, { patientId, providerId, date, startTime, durationMin: 30 })).appointment;
    const upcoming = await book(clinic.provider2Id, "2031-03-03");
    const alreadyOver = await book(clinic.provider2Id, "2031-02-28");
    const cancelled = await book(clinic.provider2Id, "2031-03-04");
    await changeAppointmentStatus(clinic.receptionist, cancelled.id, { status: "cancelled", reason: "Otkazano" });
    const beyondWindow = await book(clinic.provider2Id, "2031-06-16"); // more than 90 days after NOW
    const otherDoctors = await book(clinic.providerId, "2031-03-05");
    const { connectionId } = await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dentist@example.com"), redirectUri: "r" });
    return { clinic, google, deps, connectionId, upcoming, alreadyOver, cancelled, beyondWindow, otherDoctors };
  }

  it("queues the doctor's upcoming appointments of the next 90 days, and nothing else", async () => {
    const { clinic, upcoming } = await bookThenConnect();
    const queuedAppointmentIds = (await pendingJobs(clinic)).map((job) => job.appointmentId);
    expect(queuedAppointmentIds).toEqual([upcoming.id]);
  });

  it("puts those appointments into the new Google calendar", async () => {
    const { clinic, google, deps, connectionId, upcoming } = await bookThenConnect();
    await processCalendarSyncJobsWithinBudget(deps, { connectionIds: [connectionId] });
    const connection = await connectionFor(clinic, clinic.dentist.membershipId);
    expect([...eventsIn(google, connection.googleCalendarId).keys()]).toEqual([googleEventIdFor(upcoming.id)]);
  });

  it("does not queue an appointment twice when the doctor reconnects", async () => {
    const { clinic, google, deps } = await bookThenConnect();
    await completeGoogleConnect(clinic.dentist, deps, { code: google.codeFor("dentist@example.com"), redirectUri: "r" });
    expect(await pendingJobs(clinic)).toHaveLength(1);
  });
});

describe("running batches one after another", () => {
  it("keeps sending batches until the queue is empty", async () => {
    const { clinic, deps, patientId } = await connectedClinic();
    for (const startTime of ["09:00", "10:00", "11:00"]) {
      await createAppointment(clinic.receptionist, { patientId, providerId: clinic.provider2Id, date: DAY, startTime, durationMin: 30 });
    }
    const connection = await connectionFor(clinic, clinic.dentist.membershipId);

    const result = await processCalendarSyncJobsWithinBudget(deps, { connectionIds: [connection.id], limit: 1 });

    expect(result).toEqual({ synced: 3, failed: 0 });
    expect(await pendingJobs(clinic)).toEqual([]);
  });

  it("stops at the first failure instead of retrying in a loop", async () => {
    const { clinic, google, deps, patientId } = await connectedClinic();
    await createAppointment(clinic.receptionist, { patientId, providerId: clinic.provider2Id, date: DAY, startTime: "09:00", durationMin: 30 });
    const connection = await connectionFor(clinic, clinic.dentist.membershipId);
    google.failCalendarApiWith = new GoogleApiError("event update", 503, null);

    expect(await processCalendarSyncJobsWithinBudget(deps, { connectionIds: [connection.id] })).toEqual({ synced: 0, failed: 1 });
  });

  it("stops when the time budget is used up", async () => {
    const { clinic, deps, patientId } = await connectedClinic();
    for (const startTime of ["09:00", "10:00"]) {
      await createAppointment(clinic.receptionist, { patientId, providerId: clinic.provider2Id, date: DAY, startTime, durationMin: 30 });
    }
    const connection = await connectionFor(clinic, clinic.dentist.membershipId);
    let clockMs = NOW.getTime();
    const tickingDeps = { ...deps, now: () => new Date((clockMs += 10_000)) };

    const result = await processCalendarSyncJobsWithinBudget(tickingDeps, { connectionIds: [connection.id], limit: 1 }, 5_000);

    expect(result).toEqual({ synced: 1, failed: 0 });
    expect(await pendingJobs(clinic)).toHaveLength(1);
  });
});
