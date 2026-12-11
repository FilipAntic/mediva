import { prisma } from "../db/client";
import { auditSystem } from "../audit";
import { conflict, notFound } from "../errors";
import { parseInput } from "../validate";
import { supportSessionSchema } from "@/lib/validation";
import type { PlatformContext } from "./platform";

/** How long one support session lasts; the admin starts a new one if more time is needed. */
export const SUPPORT_SESSION_MINUTES = 60;

/** Membership id used in a support context: matches no membership, so "my tasks" and similar stay empty. */
export const SUPPORT_MEMBERSHIP_ID = "00000000-0000-0000-0000-000000000000";

/**
 * A platform admin enters a clinic to help or fix something. Needs a reason; ends after SUPPORT_SESSION_MINUTES.
 * The start (with the reason) is written to the clinic's own audit log, so the clinic can see it.
 */
export async function startSupportSession(p: PlatformContext, tenantId: string, raw: unknown, now = new Date()) {
  const { reason } = parseInput(supportSessionSchema, raw);
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { status: true } });
  if (!tenant) throw notFound("Ordinacija nije pronađena.");
  if (tenant.status !== "active") throw conflict("Ordinacija je suspendovana; aktivirajte je pre ulaska.");
  const expiresAt = new Date(now.getTime() + SUPPORT_SESSION_MINUTES * 60_000);
  const session = await prisma.$transaction(async (tx) => {
    await tx.supportSession.updateMany({ where: { adminUserId: p.userId, endedAt: null, expiresAt: { gt: now } }, data: { endedAt: now } });
    return tx.supportSession.create({ data: { tenantId, adminUserId: p.userId, reason, startedAt: now, expiresAt } });
  });
  await auditSystem({
    action: "platform.support_started", tenantId, actorUserId: p.userId, entityType: "Tenant", entityId: tenantId,
    ip: p.ip, userAgent: p.userAgent, metadata: { reason, expiresAt: expiresAt.toISOString() },
  });
  return session;
}

/** Ends the admin's open support session(s). */
export async function endSupportSession(adminUserId: string, now = new Date()) {
  const open = await prisma.supportSession.findMany({ where: { adminUserId, endedAt: null, expiresAt: { gt: now } }, select: { id: true, tenantId: true } });
  if (open.length === 0) return;
  await prisma.supportSession.updateMany({ where: { id: { in: open.map((s) => s.id) } }, data: { endedAt: now } });
  for (const s of open) {
    await auditSystem({ action: "platform.support_ended", tenantId: s.tenantId, actorUserId: adminUserId, entityType: "Tenant", entityId: s.tenantId });
  }
}

/** The admin's running support session in this clinic, if any. */
export function findActiveSupportSession(adminUserId: string, tenantId: string, now = new Date()) {
  return prisma.supportSession.findFirst({
    where: { adminUserId, tenantId, endedAt: null, expiresAt: { gt: now } },
    orderBy: { startedAt: "desc" },
    select: { id: true, expiresAt: true, reason: true },
  });
}
