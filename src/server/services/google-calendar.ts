import type { TenantContext } from "../auth/context";
import { audit } from "../audit";
import { tenantDb } from "../db/tenant-db";
import { AppError, forbidden } from "../errors";
import type { GoogleCalendarApi } from "../google/calendar-api";
import type { GoogleCalendarConfig } from "../google/config";
import { CALENDAR_SCOPE, type GoogleOAuthClient } from "../google/oauth-client";
import { CONNECTION_ERRORS } from "../google/sync-plan";
import { queueUpcomingAppointments } from "./google-calendar-sync";
import { decryptToken, encryptToken } from "../google/token-crypto";

/**
 * Connecting and disconnecting a doctor's Google Calendar (one-way sync, see spec backlog item 1).
 * Google is reached only through the injected clients, so tests run against a fake Google.
 */
export type GoogleCalendarDeps = {
  config: GoogleCalendarConfig;
  oauth: GoogleOAuthClient;
  calendarApi: GoogleCalendarApi;
  now: () => Date;
};

const CALENDAR_NAME_PREFIX = "Mediva";

/**
 * Only doctors have appointments, so only a doctor's own login may connect a calendar (not support sessions).
 * Also checked before sending the doctor to Google, so a non-doctor never sees Google's consent screen.
 */
export async function assertGoogleConnectAllowed(ctx: TenantContext): Promise<void> {
  if (ctx.support) throw forbidden("Google Kalendar povezuje sam doktor, ne podrška.");
  const provider = await tenantDb(ctx.tenantId).provider.findFirst({
    where: { membershipId: ctx.membershipId, active: true },
    select: { id: true },
  });
  if (!provider) throw forbidden("Google Kalendar mogu da povežu samo doktori sa svojim terminima.");
}

/**
 * Finishes the connect after Google's redirect: tokens, account e-mail, the "Mediva – <clinic>" calendar
 * (reused when the same Google account reconnects, unless the doctor deleted it) and the encrypted refresh token.
 * Queues the doctor's upcoming appointments, so they appear in Google too (the caller runs the queue).
 */
export async function completeGoogleConnect(
  ctx: TenantContext,
  deps: GoogleCalendarDeps,
  input: { code: string; redirectUri: string },
): Promise<{ googleAccountEmail: string; connectionId: string }> {
  await assertGoogleConnectAllowed(ctx);
  const tokens = await deps.oauth.exchangeCode(input.code, input.redirectUri);
  if (!tokens.grantedScopes.includes(CALENDAR_SCOPE)) {
    throw new AppError("VALIDATION", "Dozvolite Medivi pristup kalendaru da bi se termini prikazivali u Google Kalendaru.");
  }
  const googleAccountEmail = await deps.oauth.getAccountEmail(tokens.accessToken);
  const db = tenantDb(ctx.tenantId);
  const existing = await db.googleCalendarConnection.findFirst({ where: { membershipId: ctx.membershipId } });
  const canReuseCalendar = existing?.googleAccountEmail === googleAccountEmail && existing.lastError !== CONNECTION_ERRORS.calendarMissing;
  const googleCalendarId =
    existing && canReuseCalendar
      ? existing.googleCalendarId
      : await deps.calendarApi.createCalendar(tokens.accessToken, `${CALENDAR_NAME_PREFIX} – ${ctx.tenantName}`, ctx.timezone);
  const connectionData = {
    googleAccountEmail,
    googleCalendarId,
    encryptedRefreshToken: encryptToken(tokens.refreshToken, deps.config.tokenEncryptionKey),
    status: "active" as const,
    lastError: null,
  };
  const connection = await db.googleCalendarConnection.upsert({
    where: { tenantId_membershipId: { tenantId: ctx.tenantId, membershipId: ctx.membershipId } },
    create: { tenantId: ctx.tenantId, membershipId: ctx.membershipId, ...connectionData },
    update: { ...connectionData, connectedAt: deps.now() },
  });
  await audit(ctx, { action: "google_calendar.connected", entityType: "GoogleCalendarConnection", entityId: connection.id });
  await queueUpcomingAppointments({ tenantId: ctx.tenantId, connectionId: connection.id, membershipId: ctx.membershipId, now: deps.now() });
  return { googleAccountEmail, connectionId: connection.id };
}

/**
 * Removes the doctor's connection: deletes Mediva's calendar in Google (patient names leave Google),
 * revokes access, then forgets the token. Google-side cleanup is best effort: a doctor who already revoked
 * access in Google must still be able to disconnect in Mediva.
 */
export async function disconnectGoogleCalendar(ctx: TenantContext, deps: GoogleCalendarDeps): Promise<void> {
  const db = tenantDb(ctx.tenantId);
  const connection = await db.googleCalendarConnection.findFirst({ where: { membershipId: ctx.membershipId } });
  if (!connection) return;
  await removeFromGoogle(deps, connection.encryptedRefreshToken, connection.googleCalendarId).catch((error: Error) => {
    console.error("[google-calendar] cleanup at Google failed during disconnect", { connectionId: connection.id, error: error.name });
  });
  await db.googleCalendarConnection.delete({ where: { id: connection.id } });
  await audit(ctx, { action: "google_calendar.disconnected", entityType: "GoogleCalendarConnection", entityId: connection.id });
}

async function removeFromGoogle(deps: GoogleCalendarDeps, encryptedRefreshToken: string, calendarId: string): Promise<void> {
  const refreshToken = decryptToken(encryptedRefreshToken, deps.config.tokenEncryptionKey);
  const accessToken = await deps.oauth.refreshAccessToken(refreshToken);
  await deps.calendarApi.deleteCalendar(accessToken, calendarId);
  await deps.oauth.revokeToken(refreshToken);
}

export type GoogleCalendarStatus =
  | { kind: "not_connected" }
  | {
      kind: "connected";
      googleAccountEmail: string;
      status: "active" | "reconnect_required";
      lastSyncedAt: Date | null;
      /** A connection error code (see CONNECTION_ERRORS) or the last job's error description. */
      lastError: string | null;
      /** Appointments still waiting to be sent. */
      pendingCount: number;
      /** Of those, how many already failed at least once. */
      failedCount: number;
    };

/** The doctor's own connection for the calendar page. Null for users without appointments of their own. */
export async function getGoogleCalendarStatus(ctx: TenantContext): Promise<GoogleCalendarStatus | null> {
  if (ctx.support) return null;
  const db = tenantDb(ctx.tenantId);
  const [provider, connection] = await Promise.all([
    db.provider.findFirst({ where: { membershipId: ctx.membershipId, active: true }, select: { id: true } }),
    db.googleCalendarConnection.findFirst({
      where: { membershipId: ctx.membershipId },
      include: { _count: { select: { syncJobs: true } } },
    }),
  ]);
  if (!provider) return null;
  if (!connection) return { kind: "not_connected" };
  const pendingCount = connection._count.syncJobs;
  const failedCount = pendingCount === 0 ? 0 : await db.calendarSyncJob.count({ where: { connectionId: connection.id, attempts: { gt: 0 } } });
  return {
    kind: "connected",
    googleAccountEmail: connection.googleAccountEmail,
    status: connection.status,
    lastSyncedAt: connection.lastSyncedAt,
    lastError: connection.lastError,
    pendingCount,
    failedCount,
  };
}

/**
 * "Pošalji ponovo": makes the doctor's waiting jobs due now, also those that gave up. Returns the connection to
 * run, or null when there is nothing to retry here (not connected, or the doctor must reconnect first).
 */
export async function retryGoogleCalendarSync(ctx: TenantContext, now: Date): Promise<string | null> {
  const db = tenantDb(ctx.tenantId);
  const connection = await db.googleCalendarConnection.findFirst({ where: { membershipId: ctx.membershipId }, select: { id: true, status: true } });
  if (!connection || connection.status !== "active") return null;
  await db.calendarSyncJob.updateMany({ where: { connectionId: connection.id }, data: { attempts: 0, nextAttemptAt: now, lastError: null } });
  return connection.id;
}
