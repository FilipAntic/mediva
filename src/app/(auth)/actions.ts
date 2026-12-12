"use server";

import { mayRequestPasswordReset } from "@/server/services/password-reset";
import { mayAttemptLogin } from "@/server/services/login-throttle";
import { sendPasswordResetEmail } from "@/server/auth/supabase-admin";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/server/auth/supabase-server";
import { ACTIVE_TENANT_COOKIE, getAuthUserId, requestMeta } from "@/server/auth/session";
import { resolveTenantContext } from "@/server/auth/tenant-context";
import { prisma } from "@/server/db/client";
import { auditSystem } from "@/server/audit";
import { env } from "@/server/env";
import { safeNextPath } from "@/lib/safe-redirect";
import type { ActionState } from "@/lib/action-state";
import { toFieldErrors } from "@/lib/validation";
import { createHash } from "node:crypto";

/**
 * Record a login/logout in the activity log of every clinic the user is active in (so clinic owners
 * see it), or once at platform level if the user has no active clinic.
 */
async function auditLoginEvent(action: "auth.login" | "auth.logout", userId: string, meta: { ip: string | null; userAgent: string | null }) {
  const memberships = await prisma.membership.findMany({ where: { userId, status: "active" }, select: { tenantId: true } });
  if (memberships.length === 0) return auditSystem({ action, actorUserId: userId, ...meta });
  for (const m of memberships) await auditSystem({ action, actorUserId: userId, tenantId: m.tenantId, ...meta });
}

const emailHash = (email: string) => createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 16);

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email({ error: "Unesite ispravnu e-mail adresu." })),
  password: z.string().min(1, "Unesite lozinku.").max(200),
  next: z.string().optional(),
});

export async function loginAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { status: "error", message: "Proverite unete podatke.", fieldErrors: toFieldErrors(parsed.error) };
  const { email, password, next } = parsed.data;
  const meta = await requestMeta();

  if (!(await mayAttemptLogin({ emailHash: emailHash(email), ip: meta.ip }))) {
    await auditSystem({ action: "auth.login_throttled", metadata: { emailHash: emailHash(email) }, ...meta });
    // Same answer whether or not the account exists (no account enumeration).
    return { status: "error", message: "Previše neuspešnih pokušaja. Sačekajte 15 minuta ili zatražite novu lozinku." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    await auditSystem({ action: "auth.login_failed", metadata: { emailHash: emailHash(email), reason: error?.code ?? "unknown" }, ...meta });
    if (error?.status === 429) return { status: "error", message: "Previše pokušaja. Sačekajte nekoliko minuta pa pokušajte ponovo." };
    return { status: "error", message: "Pogrešan e-mail ili lozinka." };
  }

  const user = await prisma.user.findUnique({ where: { id: data.user.id } });
  if (!user) {
    // Authenticated identity without an application account (not invited to any clinic).
    await supabase.auth.signOut();
    await auditSystem({ action: "auth.login_failed", actorUserId: data.user.id, metadata: { reason: "no_app_user" }, ...meta });
    return { status: "error", message: "Nalog nije povezan ni sa jednom ordinacijom." };
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await auditLoginEvent("auth.login", user.id, meta);
  if (user.isPlatformAdmin && !next) {
    const clinics = await prisma.membership.count({ where: { userId: user.id, status: "active", tenant: { status: "active" } } });
    if (clinics === 0) redirect("/platform");
  }
  redirect(safeNextPath(next));
}

export async function logoutAction(): Promise<void> {
  const userId = await getAuthUserId();
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  (await cookies()).delete(ACTIVE_TENANT_COOKIE);
  if (userId) await auditLoginEvent("auth.logout", userId, await requestMeta());
  redirect("/login");
}

export async function forgotPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ email: z.string().trim().toLowerCase().pipe(z.email({ error: "Unesite ispravnu e-mail adresu." })) }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { status: "error", message: "Proverite unete podatke.", fieldErrors: toFieldErrors(parsed.error) };
  const hash = emailHash(parsed.data.email);
  if (await mayRequestPasswordReset(hash)) {
    const sentOurOwn = await sendPasswordResetEmail(parsed.data.email);
    if (!sentOurOwn) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
        redirectTo: `${env.appUrl}/auth/callback?next=/auth/set-password`,
      });
      if (error?.status === 429) return { status: "error", message: "Previše zahteva. Pokušajte ponovo za nekoliko minuta." };
    }
  }
  await auditSystem({ action: "auth.password_reset_requested", metadata: { emailHash: emailHash(parsed.data.email) }, ...(await requestMeta()) });
  // Same response whether or not the account exists (no account enumeration).
  return { status: "success", message: "Ako nalog postoji, poslali smo vam e-mail sa linkom za postavljanje nove lozinke." };
}

const passwordSchema = z
  .object({
    password: z
      .string()
      .min(10, "Lozinka mora imati najmanje 10 karaktera.")
      .max(128, "Lozinka je predugačka.")
      .refine((p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p), "Lozinka mora sadržati mala i velika slova i cifru."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Lozinke se ne poklapaju." });

export async function setPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await getAuthUserId();
  if (!userId) return { status: "error", message: "Link je istekao. Zatražite novi link za postavljanje lozinke." };
  const parsed = passwordSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { status: "error", message: "Proverite unete podatke.", fieldErrors: toFieldErrors(parsed.error) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    const weak = error.code === "weak_password" || error.code === "same_password";
    return {
      status: "error",
      message: weak ? "Lozinka nije prihvaćena — izaberite jaču lozinku koja se razlikuje od prethodne." : "Postavljanje lozinke nije uspelo. Pokušajte ponovo.",
    };
  }
  // First password after an invitation activates pending clinic memberships.
  await prisma.membership.updateMany({ where: { userId, status: "invited" }, data: { status: "active" } });
  await prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } }).catch(() => undefined);
  await auditSystem({ action: "auth.password_set", actorUserId: userId, ...(await requestMeta()) });
  redirect("/");
}

export async function selectClinicAction(fd: FormData): Promise<void> {
  const userId = await getAuthUserId();
  if (!userId) redirect("/login");
  const tenantId = String(fd.get("tenantId") ?? "");
  const r = await resolveTenantContext(userId, tenantId);
  // Only set the cookie if the user really has an active membership there.
  if (r.kind === "ok" && r.ctx.tenantId === tenantId) {
    (await cookies()).set(ACTIVE_TENANT_COOKIE, tenantId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 180,
    });
  }
  redirect("/");
}
