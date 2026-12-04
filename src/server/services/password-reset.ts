import { prisma } from "../db/client";

/** At most this many reset e-mails per address in the window (Supabase enforced this before we sent our own). */
export const RESET_EMAILS_PER_WINDOW = 3;
export const RESET_WINDOW_MS = 15 * 60 * 1000;

/** True when another reset e-mail may go to this address (counted from earlier requests in the audit log). */
export async function mayRequestPasswordReset(emailHash: string, now: Date = new Date()): Promise<boolean> {
  const recent = await prisma.auditLog.count({
    where: {
      action: "auth.password_reset_requested",
      metadata: { path: ["emailHash"], equals: emailHash },
      createdAt: { gte: new Date(now.getTime() - RESET_WINDOW_MS) },
    },
  });
  return recent < RESET_EMAILS_PER_WINDOW;
}
