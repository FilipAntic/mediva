import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "./supabase-server";
import { resolveTenantContext } from "./tenant-context";
import type { TenantContext } from "./context";
import { AppError } from "../errors";
import { prisma } from "../db/client";
import { env } from "../env";
import { platformContextFor, type PlatformContext } from "../services/platform";

export const ACTIVE_TENANT_COOKIE = "mf_tenant";
/** The location (office) this browser works at. Validated against the clinic's active locations. */
export const ACTIVE_LOCATION_COOKIE = "mf_location";

/** Verified auth claims (JWT signature/expiry checked by Supabase `getClaims`). `aal2` = second factor verified. */
export const getAuthClaims = cache(async (): Promise<{ sub: string; aal: string } | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { sub: data.claims.sub, aal: String(data.claims.aal ?? "aal1") };
});

/** Verified auth user id. */
export const getAuthUserId = cache(async (): Promise<string | null> => (await getAuthClaims())?.sub ?? null);

export const getCurrentUser = cache(async () => {
  const id = await getAuthUserId();
  if (!id) return null;
  return prisma.user.findUnique({ where: { id }, select: { id: true, email: true, fullName: true, isPlatformAdmin: true } });
});

export async function requestMeta() {
  const h = await headers();
  return {
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null,
    userAgent: h.get("user-agent"),
  };
}

const resolve = cache(async () => {
  const claims = await getAuthClaims();
  if (!claims) return { kind: "unauthenticated" as const };
  const jar = await cookies();
  const preferred = jar.get(ACTIVE_TENANT_COOKIE)?.value ?? null;
  // A platform admin's support session counts only with a verified second factor, like the platform panel.
  const request = { ...(await requestMeta()), supportAllowed: claims.aal === "aal2" };
  return resolveTenantContext(claims.sub, preferred, request, jar.get(ACTIVE_LOCATION_COOKIE)?.value ?? null);
});

/** For pages: returns the context or redirects to login / clinic chooser / no-access. */
export async function requireTenantContext(): Promise<TenantContext> {
  const r = await resolve();
  if (r.kind === "unauthenticated") redirect("/login");
  if (r.kind === "no_access") {
    // A self-registered account that hasn't created its clinic yet continues the registration.
    const userId = await getAuthUserId();
    const user = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { isPlatformAdmin: true, _count: { select: { memberships: true } } } }) : null;
    // A platform admin without a clinic works in the platform panel, not in a clinic.
    if (user?.isPlatformAdmin && user._count.memberships === 0) redirect("/platform");
    if (env.signupEnabled && user && user._count.memberships === 0) redirect("/onboarding");
    redirect("/no-access");
  }
  if (r.kind === "choose") redirect("/select-clinic");
  return r.ctx;
}

/** For Server Actions: throws instead of redirecting. */
export async function getActionContext(): Promise<TenantContext> {
  const r = await resolve();
  if (r.kind !== "ok") throw new AppError("UNAUTHENTICATED", "Sesija je istekla. Prijavite se ponovo.");
  return r.ctx;
}

export async function getContextResolution() {
  return resolve();
}

// ── Platform operator ─────────────────────────────────────────────────────────

/**
 * For platform pages. Non-admins get a 404 (the panel's existence is not revealed).
 * Requires a verified second factor (TOTP, session `aal2`) unless `allowAal1` (only the MFA page itself).
 */
export async function requirePlatformAdmin({ allowAal1 = false } = {}): Promise<PlatformContext> {
  const claims = await getAuthClaims();
  if (!claims) redirect("/login?next=/platform");
  let p: PlatformContext;
  try {
    p = await platformContextFor(claims.sub, await requestMeta());
  } catch {
    notFound();
  }
  if (!allowAal1 && claims.aal !== "aal2") redirect("/platform/mfa");
  return p;
}

/** For platform Server Actions: same checks, throws instead of redirecting. */
export async function getPlatformActionContext({ allowAal1 = false } = {}): Promise<PlatformContext> {
  const claims = await getAuthClaims();
  if (!claims) throw new AppError("UNAUTHENTICATED", "Sesija je istekla. Prijavite se ponovo.");
  const p = await platformContextFor(claims.sub, await requestMeta());
  if (!allowAal1 && claims.aal !== "aal2") throw new AppError("FORBIDDEN", "Potrebna je dvofaktorska potvrda.");
  return p;
}
