import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/server/db/client";
import { generateFollowUps } from "@/server/services/followup/engine";
import { purgeExpiredLeads } from "@/server/services/leads";

/**
 * Daily follow-up generation for all active clinics. Called by Vercel Cron (vercel.json), which sends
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
  return NextResponse.json({ ...results, leadsPurged });
}
