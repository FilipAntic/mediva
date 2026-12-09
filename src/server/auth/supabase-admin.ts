import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "../env";
import type { IdentityAdmin } from "../services/staff";
import type { InviteResender } from "../services/invitations";
import { AppError } from "../errors";
import { createResendMailer, mailerConfigFromEnv } from "../email/mailer";
import { inviteEmail, passwordResetEmail } from "../email/templates";
import { confirmLink, nextPathFrom, type EmailLinkType } from "../email/links";

const INVITE_FAILED = "Slanje pozivnice nije uspelo. Pokušajte ponovo ili proverite e-mail adresu.";
const mailer = () => createResendMailer(mailerConfigFromEnv());

/** Service-role Supabase client. SERVER ONLY — never expose the secret key to the browser. */
function adminClient() {
  return createClient(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Invitations: with Resend configured, we create the link and send our own Serbian e-mail; otherwise Supabase
 * sends its template. If our e-mail fails, the just-created login is removed so the invitation can be retried.
 */
export const supabaseIdentityAdmin: IdentityAdmin = {
  async inviteUser(email, redirectTo, metadata) {
    const sender = mailer();
    if (sender.isConfigured()) {
      const admin = adminClient().auth.admin;
      const { data, error } = await admin.generateLink({ type: "invite", email, options: { data: metadata, redirectTo } });
      const tokenHash = data?.properties?.hashed_token;
      if (error || !data?.user || !tokenHash) {
        console.error("[auth] invite link failed", { status: error?.status, code: error?.code });
        throw new AppError("CONFLICT", INVITE_FAILED);
      }
      try {
        const url = confirmLink(env.appUrl, tokenHash, "invite", nextPathFrom(redirectTo));
        await sender.send(email, inviteEmail({ kind: metadata?.signup === "true" ? "signup" : "staff", url, fullName: metadata?.full_name ?? null }));
      } catch (e) {
        console.error("[email] invite e-mail failed", { status: (e as { status?: number }).status ?? null });
        await admin.deleteUser(data.user.id).catch(() => console.error("[auth] cleanup after failed invite failed"));
        throw new AppError("CONFLICT", INVITE_FAILED);
      }
      return { userId: data.user.id };
    }
    const { data, error } = await adminClient().auth.admin.inviteUserByEmail(email, { redirectTo, data: metadata });
    if (error || !data.user) {
      console.error("[auth] invite failed", { status: error?.status, code: error?.code });
      throw new AppError("CONFLICT", INVITE_FAILED);
    }
    return { userId: data.user.id };
  },
};

/**
 * A new invitation link for a login that exists but was never activated. Never deletes the login (unlike a first
 * invitation, whose cleanup on failure is safe because the login was just created). Someone who already opened an
 * earlier link has a confirmed address, so an invite link is refused; a recovery link then leads to the same
 * set-password page.
 */
export const supabaseInviteResender: InviteResender = {
  async resendInvite(email, redirectTo, metadata) {
    const sender = mailer();
    const admin = adminClient().auth.admin;
    if (!sender.isConfigured()) {
      const { error } = await admin.inviteUserByEmail(email, { redirectTo, data: metadata });
      if (error) {
        console.error("[auth] repeat invite failed", { status: error.status, code: error.code });
        throw new AppError("CONFLICT", INVITE_FAILED);
      }
      return;
    }
    let type: EmailLinkType = "invite";
    const invite = await admin.generateLink({ type: "invite", email, options: { data: metadata, redirectTo } });
    let tokenHash = invite.data?.properties?.hashed_token;
    if (invite.error || !tokenHash) {
      const recovery = await admin.generateLink({ type: "recovery", email, options: { redirectTo } });
      tokenHash = recovery.data?.properties?.hashed_token;
      type = "recovery";
      if (recovery.error || !tokenHash) {
        console.error("[auth] repeat invite link failed", { status: recovery.error?.status, code: recovery.error?.code });
        throw new AppError("CONFLICT", INVITE_FAILED);
      }
    }
    try {
      const url = confirmLink(env.appUrl, tokenHash, type, nextPathFrom(redirectTo));
      await sender.send(email, inviteEmail({ kind: "staff", url, fullName: metadata?.full_name ?? null }));
    } catch (e) {
      console.error("[email] repeat invite e-mail failed", { status: (e as { status?: number }).status ?? null });
      throw new AppError("CONFLICT", INVITE_FAILED);
    }
  },
};

/**
 * "Forgot password" with our own e-mail (Resend configured). Returns false when Resend is not configured, so the
 * caller falls back to Supabase. Silent when the address has no account (no account enumeration).
 */
export async function sendPasswordResetEmail(email: string): Promise<boolean> {
  const sender = mailer();
  if (!sender.isConfigured()) return false;
  const { data, error } = await adminClient().auth.admin.generateLink({ type: "recovery", email });
  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) return true;
  try {
    await sender.send(email, passwordResetEmail({ url: confirmLink(env.appUrl, tokenHash, "recovery") }));
  } catch (e) {
    console.error("[email] password reset e-mail failed", { status: (e as { status?: number }).status ?? null });
  }
  return true;
}
