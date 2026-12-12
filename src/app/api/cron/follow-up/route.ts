import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/server/db/client";
import { generateFollowUps } from "@/server/services/followup/engine";
import { purgeExpiredLeads } from "@/server/services/leads";
import { env } from "@/server/env";
import { describeGoogleError } from "@/server/google/http";
import { createLiveCalendarSyncDeps } from "@/server/google/live-deps";
import { processCalendarSyncJobsWithinBudget, type SyncRunResult } from "@/server/services/google-calendar-sync";

/**
 * Daily follow-up generation for all active clinics, plus Google Calendar sync jobs that are due (retries and
 * the rest of initial syncs; on Vercel Hobby this is the only scheduled run). Called by Vercel Cron (vercel.json), which sends
 * "Authorization: Bearer $CRON_SECRET". Without a configured secret the endpoint refuses to run.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || auth.length !== expected.length || !timingSafeEqual(Buffer.from(auth), Buffer.from(expected))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const tenants = await prisma.tenant.findMany({ where: { status: "active" }, select: { id: true } });
  const results = { clinics: tenants.length, created: 0, resolved: 0, failed: 0 };
  for (const t of tenants) {
    try {
      const r = await generateFollowUps(t.id);
      results.created += r.created;
      results.resolved += r.resolved;
    } catch {
      results.failed += 1; // one clinic's failure must not stop the others
      console.error("[cron] follow-up generation failed", { tenantId: t.id });
    }
  }
  // Website requests: retention from the privacy policy (24 months after last contact).
  let leadsPurged = 0;
  try {
    leadsPurged = await purgeExpiredLeads();
  } catch {
    console.error("[cron] lead retention purge failed");
  }
  const calendarSync = await runDueCalendarSync();
  return NextResponse.json({ ...results, leadsPurged, calendarSync });
}

/** Separate from the work above: a Google problem must not stop follow-ups, and the other way round. */
async function runDueCalendarSync(): Promise<SyncRunResult | null> {
  try {
    const config = env.googleCalendar;
    if (!config) return null;
    return await processCalendarSyncJobsWithinBudget(createLiveCalendarSyncDeps(config, env.appUrl));
  } catch (error) {
    console.error(`[cron] Google Calendar sync failed: ${describeGoogleError(error)}`);
    return null;
  }
}
