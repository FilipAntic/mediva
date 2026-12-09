/**
 * Sending an invitation again to someone who was invited but has not set a password yet (clinic staff and clinic
 * owners). Shared by the clinic's staff settings and the platform admin; each caller checks its own permission
 * and writes its own audit entry.
 */
import { prisma } from "../db/client";
import { AppError, conflict } from "../errors";

/** At most this many repeat invitations per person in the window, so nobody's inbox gets flooded by mistake. */
export const INVITE_RESENDS_PER_WINDOW = 3;
export const INVITE_RESEND_WINDOW_MS = 15 * 60 * 1000;
/** Audit actions that count as a repeat invitation (clinic side and platform side). */
export const INVITE_RESENT_ACTIONS = ["staff.invite_resent", "platform.owner_invite_resent"] as const;

/** Sends a fresh link to set a password to an existing, not yet activated login. Never deletes the login. */
export interface InviteResender {
  resendInvite(email: string, redirectTo: string, data?: Record<string, string>): Promise<void>;
}

export interface PendingMember {
  id: string;
  tenantId: string;
  status: string;
  user: { email: string; fullName: string };
}

export function setPasswordRedirect(appUrl: string): string {
  return `${appUrl.replace(/\/$/, "")}/auth/callback?next=/auth/set-password`;
}

/**
 * Sends the member a new invitation link. Refuses when the member is already active (or disabled) and when the
 * member was invited again too often recently.
 */
export async function sendPendingInvitation(member: PendingMember, sender: InviteResender, appUrl: string, now: Date = new Date()): Promise<void> {
  if (member.status !== "invited") throw conflict("Ova osoba je već aktivirala nalog, pozivnica nije potrebna.");
  const recent = await prisma.auditLog.count({
    where: {
      tenantId: member.tenantId,
      entityId: member.id,
      action: { in: [...INVITE_RESENT_ACTIONS] },
      createdAt: { gte: new Date(now.getTime() - INVITE_RESEND_WINDOW_MS) },
    },
  });
  if (recent >= INVITE_RESENDS_PER_WINDOW) {
    throw new AppError("CONFLICT", "Pozivnica je poslata više puta u poslednjih 15 minuta. Pokušajte ponovo kasnije.");
  }
  await sender.resendInvite(member.user.email, setPasswordRedirect(appUrl), { full_name: member.user.fullName });
}
