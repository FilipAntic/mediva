"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACTIVE_TENANT_COOKIE, getAuthUserId, requestMeta } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import { registerClinic, startSignup } from "@/server/services/signup";
import { supabaseIdentityAdmin } from "@/server/auth/supabase-admin";
import { env } from "@/server/env";
import type { ActionState } from "@/lib/action-state";

export async function signupAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const meta = await requestMeta();
    await startSignup(formToObject(fd), { idp: supabaseIdentityAdmin, appUrl: env.appUrl, enabled: env.signupEnabled, ip: meta.ip });
    // Same message whether or not the address already has an account (no account enumeration).
    return { status: "success", message: "Proverite e-mail. Ako adresa još nije registrovana, poslali smo link za potvrdu i postavljanje lozinke." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function registerClinicAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let tenantId: string;
  let isLaboratory: boolean;
  try {
    const userId = await getAuthUserId();
    if (!userId) return { status: "error", message: "Sesija je istekla. Prijavite se ponovo." };
    const t = await registerClinic(userId, formToObject(fd), { enabled: env.signupEnabled, termsVersion: env.termsVersion });
    tenantId = t.id;
    isLaboratory = t.vertical === "laboratory";
  } catch (e) {
    return toActionError(e);
  }
  (await cookies()).set(ACTIVE_TENANT_COOKIE, tenantId, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 180,
  });
  // Working hours and chairs mean nothing in a laboratory; it starts with its own list of first steps.
  redirect(isLaboratory ? "/lab/overview?welcome=1" : "/onboarding/setup");
}
