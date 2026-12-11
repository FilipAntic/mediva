import { prisma } from "../db/client";
import { conflict, notFound } from "../errors";
import { parseInput } from "../validate";
import { supportSessionSchema } from "@/lib/validation";
import type { PlatformContext } from "./platform";

/** How long one support session lasts; the admin starts a new one if more time is needed. */
export const SUPPORT_SESSION_MINUTES = 60;

/** Membership id used in a support context: matches no membership, so "my tasks" and similar stay empty. */
export const SUPPORT_MEMBERSHIP_ID = "00000000-0000-0000-0000-000000000000";

/**
 * A platform admin enters a clinic to help or fix something; ends after SUPPORT_SESSION_MINUTES. For now (testing
 * with clinics) a reason is optional and entering is not written to the clinic's audit log; changes made inside
 * are audited as usual, under the admin's name.
 */
export async function startSupportSession(p: PlatformContext, tenantId: string, raw: unknown = {}, now = new Date()) {
  const { reason } = parseInput(supportSessionSchema, raw);
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { status: true } });
  if (!tenant) throw notFound("Ordinacija nije pronađena.");
  if (tenant.status !== "active") throw conflict("Ordinacija je suspendovana; aktivirajte je pre ulaska.");
  const expiresAt = new Date(now.getTime() + SUPPORT_SESSION_MINUTES * 60_000);
  const session = await prisma.$transaction(async (tx) => {
    await tx.supportSession.updateMany({ where: { adminUserId: p.userId, endedAt: null, expiresAt: { gt: now } }, data: { endedAt: now } });
    return tx.supportSession.create({ data: { tenantId, adminUserId: p.userId, reason, startedAt: now, expiresAt } });
  });
  return session;
}

/** Ends the admin's open support session(s). */
export async function endSupportSession(adminUserId: string, now = new Date()) {
  await prisma.supportSession.updateMany({ where: { adminUserId, endedAt: null, expiresAt: { gt: now } }, data: { endedAt: now } });
}

/** The admin's running support session in this clinic, if any. */
export function findActiveSupportSession(adminUserId: string, tenantId: string, now = new Date()) {
  return prisma.supportSession.findFirst({
    where: { adminUserId, tenantId, endedAt: null, expiresAt: { gt: now } },
    orderBy: { startedAt: "desc" },
    select: { id: true, expiresAt: true, reason: true },
  });
}
