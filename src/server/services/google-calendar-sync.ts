import type { CalendarSyncJob, GoogleCalendarConnection } from "@prisma/client";
import { prisma } from "../db/client";
import { tenantDb, type TenantTx } from "../db/tenant-db";
import type { GoogleCalendarApi, GoogleEventBody } from "../google/calendar-api";
import { buildGoogleEvent, googleEventIdFor } from "../google/event-mapping";
import {
  classifySyncFailure, decideEventAction, MAX_SYNC_ATTEMPTS, providersToSync, retryDelayMs, type SyncFailure,
} from "../google/sync-plan";
import { decryptToken } from "../google/token-crypto";
import type { GoogleCalendarDeps } from "./google-calendar";

/**
 * Runs pending Google Calendar sync jobs. A job means "make this appointment's event in this doctor's calendar
 * match Mediva"; it reads the appointment's current state, so running a job twice is harmless. System code
 * (cron, after a booking): it works across clinics and scopes every appointment read to the job's clinic.
 */
export type CalendarSyncDeps = GoogleCalendarDeps & {
  /** Base URL of the app, for the link back to the appointment. */
  appUrl: string;
  now: () => Date;
};

export type SyncRunOptions = {
  /** Only these doctors' connections, including jobs still waiting for a retry ("retry on the next change"). */
  connectionIds?: string[];
  limit?: number;
};

export type SyncRunResult = { synced: number; failed: number };

/** Keeps one run inside a serverless function's time budget; the rest waits for the next run. */
const DEFAULT_BATCH_SIZE = 50;

type JobWithConnection = CalendarSyncJob & { connection: GoogleCalendarConnection };

export async function processCalendarSyncJobs(deps: CalendarSyncDeps, options: SyncRunOptions = {}): Promise<SyncRunResult> {
  const now = deps.now();
  const jobs = await findRunnableJobs(now, options);
  const accessTokens = new Map<string, Promise<string>>();
  const stoppedConnectionIds = new Set<string>();
  const result: SyncRunResult = { synced: 0, failed: 0 };
  for (const job of jobs) {
    if (stoppedConnectionIds.has(job.connectionId)) continue;
    try {
      const accessToken = await accessTokenFor(job.connection, deps, accessTokens);
      await applyJob(job, accessToken, deps);
      await finishJob(job, now);
      result.synced += 1;
    } catch (error) {
      const failure = classifySyncFailure(error);
      if (failure.scope === "connection") stoppedConnectionIds.add(job.connectionId);
      await recordFailure(job, failure, now);
      result.failed += 1;
    }
  }
  return result;
}

function findRunnableJobs(now: Date, options: SyncRunOptions): Promise<JobWithConnection[]> {
  const selection = options.connectionIds ? { connectionId: { in: options.connectionIds } } : { nextAttemptAt: { lte: now } };
  return prisma.calendarSyncJob.findMany({
    where: { ...selection, attempts: { lt: MAX_SYNC_ATTEMPTS }, connection: { status: "active" } },
    include: { connection: true },
    orderBy: { createdAt: "asc" },
    take: options.limit ?? DEFAULT_BATCH_SIZE,
  });
}

/** One short-lived access token per connection and run. */
function accessTokenFor(connection: GoogleCalendarConnection, deps: CalendarSyncDeps, cache: Map<string, Promise<string>>): Promise<string> {
  const cached = cache.get(connection.id);
  if (cached) return cached;
  const fresh = Promise.resolve()
    .then(() => decryptToken(connection.encryptedRefreshToken, deps.config.tokenEncryptionKey))
    .then((refreshToken) => deps.oauth.refreshAccessToken(refreshToken));
  cache.set(connection.id, fresh);
  return fresh;
}

async function applyJob(job: JobWithConnection, accessToken: string, deps: CalendarSyncDeps): Promise<void> {
  const db = tenantDb(job.tenantId);
  const appointment = await db.appointment.findFirst({
    where: { id: job.appointmentId },
    include: {
      patient: { select: { firstName: true, lastName: true } },
      location: { select: { name: true, address: true } },
      resource: { select: { name: true } },
      provider: { select: { membershipId: true } },
    },
  });
  const ownership = appointment && { status: appointment.status, providerMembershipId: appointment.provider.membershipId };
  const calendarId = job.connection.googleCalendarId;
  if (!appointment || decideEventAction(ownership, job.connection.membershipId) === "remove") {
    await deps.calendarApi.deleteEvent(accessToken, calendarId, googleEventIdFor(job.appointmentId));
    return;
  }
  const settings = await db.tenantSettings.findFirstOrThrow({ select: { timezone: true } });
  const event = buildGoogleEvent(
    { ...appointment, resourceName: appointment.resource?.name ?? null },
    { timeZone: settings.timezone, appUrl: deps.appUrl },
  );
  await upsertEvent(deps.calendarApi, accessToken, calendarId, event);
}

/** Replace first (the usual case: the event exists); create when missing; replace again if a parallel run created it. */
async function upsertEvent(api: GoogleCalendarApi, accessToken: string, calendarId: string, event: GoogleEventBody): Promise<void> {
  if ((await api.replaceEvent(accessToken, calendarId, event)) === "replaced") return;
  if ((await api.insertEvent(accessToken, calendarId, event)) === "created") return;
  await api.replaceEvent(accessToken, calendarId, event);
}

/** Deletes the job only if nobody queued a newer change meanwhile (that change re-arms the same row). */
async function finishJob(job: JobWithConnection, now: Date): Promise<void> {
  const db = tenantDb(job.tenantId);
  await db.calendarSyncJob.deleteMany({ where: { id: job.id, updatedAt: job.updatedAt } });
  await db.googleCalendarConnection.update({ where: { id: job.connectionId }, data: { lastSyncedAt: now, lastError: null } });
}

async function recordFailure(job: JobWithConnection, failure: SyncFailure, now: Date): Promise<void> {
  const db = tenantDb(job.tenantId);
  if (failure.scope === "connection") {
    // The job keeps its attempts: it is not at fault and runs again after the doctor reconnects.
    await db.googleCalendarConnection.update({
      where: { id: job.connectionId },
      data: { status: "reconnect_required", lastError: failure.code },
    });
    return;
  }
  const attempts = job.attempts + 1;
  await db.calendarSyncJob.updateMany({
    where: { id: job.id, updatedAt: job.updatedAt },
    data: { attempts, lastError: failure.message, nextAttemptAt: new Date(now.getTime() + retryDelayMs(attempts)) },
  });
  await db.googleCalendarConnection.update({ where: { id: job.connectionId }, data: { lastError: failure.message } });
}

/**
 * Called inside an appointment's create/update/status transaction: (re-)queues a job for every connected
 * calendar the change touches, also connections waiting for a reconnect (their jobs run after it).
 * One query when nobody in the clinic is connected.
 */
export async function queueCalendarSync(
  tx: TenantTx,
  input: { tenantId: string; appointmentId: string; providerBefore: string | null; providerAfter: string },
): Promise<void> {
  const providerIds = providersToSync(input.providerBefore ? { providerId: input.providerBefore } : null, { providerId: input.providerAfter });
  const connections = await tx.googleCalendarConnection.findMany({
    where: { membership: { provider: { id: { in: providerIds } } } },
    select: { id: true },
  });
  for (const connection of connections) {
    const key = { tenantId: input.tenantId, connectionId: connection.id, appointmentId: input.appointmentId };
    await tx.calendarSyncJob.upsert({
      where: { tenantId_connectionId_appointmentId: key },
      create: key,
      update: { attempts: 0, nextAttemptAt: new Date(), lastError: null },
    });
  }
}

/** Right after a booking change: runs the jobs of the doctors this appointment touches (and their waiting retries). */
export async function syncAppointmentCalendars(deps: CalendarSyncDeps, tenantId: string, appointmentId: string): Promise<SyncRunResult> {
  const jobs = await tenantDb(tenantId).calendarSyncJob.findMany({ where: { appointmentId }, select: { connectionId: true } });
  if (jobs.length === 0) return { synced: 0, failed: 0 };
  return processCalendarSyncJobs(deps, { connectionIds: jobs.map((job) => job.connectionId) });
}
