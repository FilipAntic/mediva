import { prisma } from "../db/client";
import type { AuditAction } from "../audit";

/**
 * Brute-force protection for password sign-in, counted from `auth.login_failed` rows in the audit log.
 * Our own check is needed because sign-in runs in a Server Action: Supabase sees our server's address,
 * not the attacker's, so its per-IP limit cannot tell attackers apart.
 *
 * Per address: slows password guessing on one account while locking the real user out for 15 minutes at most.
 * Per IP: stops one source from trying many accounts; generous because a clinic's staff share one address.
 */
export const LOGIN_FAILURES_PER_EMAIL = 10;
export const LOGIN_FAILURES_PER_IP = 30;
export const LOGIN_THROTTLE_WINDOW_MS = 15 * 60 * 1000;

export const LOGIN_FAILED_ACTION: AuditAction = "auth.login_failed";

export type LoginAttempt = { emailHash: string; ip: string | null };

/** True when this sign-in attempt may go to Supabase; false while too many recent attempts failed. */
export async function mayAttemptLogin(attempt: LoginAttempt, now: Date = new Date()): Promise<boolean> {
  const since = new Date(now.getTime() - LOGIN_THROTTLE_WINDOW_MS);
  const failuresForEmail = await prisma.auditLog.count({
    where: { action: LOGIN_FAILED_ACTION, createdAt: { gte: since }, metadata: { path: ["emailHash"], equals: attempt.emailHash } },
  });
  if (failuresForEmail >= LOGIN_FAILURES_PER_EMAIL) return false;
  if (!attempt.ip) return true;
  const failuresForIp = await prisma.auditLog.count({
    where: { action: LOGIN_FAILED_ACTION, createdAt: { gte: since }, ip: attempt.ip },
  });
  return failuresForIp < LOGIN_FAILURES_PER_IP;
}
