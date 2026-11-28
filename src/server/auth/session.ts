import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "./supabase-server";
import { resolveTenantContext } from "./tenant-context";
import type { TenantContext } from "./context";
import { AppError } from "../errors";
import { prisma } from "../db/client";

export const ACTIVE_TENANT_COOKIE = "mf_tenant";

/** Verified auth user id (JWT signature/expiry checked by Supabase `getClaims`). */
export const getAuthUserId = cache(async (): Promise<string | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return data.claims.sub;
});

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
  const userId = await getAuthUserId();
  if (!userId) return { kind: "unauthenticated" as const };
  const preferred = (await cookies()).get(ACTIVE_TENANT_COOKIE)?.value ?? null;
  return resolveTenantContext(userId, preferred, await requestMeta());
});

/** For pages: returns the context or redirects to login / clinic chooser / no-access. */
export async function requireTenantContext(): Promise<TenantContext> {
  const r = await resolve();
  if (r.kind === "unauthenticated") redirect("/login");
  if (r.kind === "no_access") redirect("/no-access");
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
