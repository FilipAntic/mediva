"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPlatformActionContext } from "@/server/auth/session";
import { createSupabaseServerClient } from "@/server/auth/supabase-server";
import { supabaseIdentityAdmin, supabaseInviteResender } from "@/server/auth/supabase-admin";
import { toActionError, formToObject } from "@/server/action";
import { onboardTenant, resendOwnerInvitation, setTenantPlan, setUpgradeRequestStatus, setTenantStatus, type PlatformContext } from "@/server/services/platform";
import { setLeadStatus } from "@/server/services/leads";
import { auditSystem } from "@/server/audit";
import { notFound } from "@/server/errors";
import { summarizeMfaFactors } from "@/server/auth/mfa-factors";
import { supabaseMfaGateway } from "@/server/auth/supabase-mfa";
import { confirmPasskeyEnrollment, preparePasskeyEnrollment, removePasskey, type PasskeyAuditor } from "@/server/services/platform-passkeys";
import { env } from "@/server/env";
import { cookies } from "next/headers";
import { ACTIVE_LOCATION_COOKIE, ACTIVE_TENANT_COOKIE } from "@/server/auth/session";
import { startSupportSession } from "@/server/services/platform-support";
import type { ActionState } from "@/lib/action-state";

export async function onboardTenantAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    const p = await getPlatformActionContext();
    const { tenant } = await onboardTenant(p, formToObject(fd), supabaseIdentityAdmin, env.appUrl);
    id = tenant.id;
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath("/platform");
  redirect(`/platform/tenants/${id}?created=1`);
}

export async function resendOwnerInviteAction(tenantId: string, membershipId: string, _prev: ActionState): Promise<ActionState> {
  try {
    const p = await getPlatformActionContext();
    await resendOwnerInvitation(p, tenantId, membershipId, supabaseInviteResender, env.appUrl);
    revalidatePath(`/platform/tenants/${tenantId}`);
    return { status: "success", message: "Nova pozivnica je poslata vlasniku." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setTenantStatusAction(tenantId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = await getPlatformActionContext();
    await setTenantStatus(p, tenantId, formToObject(fd));
    revalidatePath(`/platform/tenants/${tenantId}`);
    revalidatePath("/platform");
    return { status: "success", message: fd.get("status") === "active" ? "Ordinacija je ponovo aktivna." : "Ordinacija je suspendovana." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setTenantPlanAction(tenantId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = await getPlatformActionContext();
    await setTenantPlan(p, tenantId, formToObject(fd));
    revalidatePath(`/platform/tenants/${tenantId}`);
    revalidatePath("/platform");
    return { status: "success", message: "Paket i moduli su sačuvani." };
  } catch (e) {
    return toActionError(e);
  }
}

// ── Two-factor (TOTP) for platform admins ─────────────────────────────────────

/** Start TOTP enrollment: removes unfinished earlier attempts, returns QR + secret for the authenticator app. */
export async function startMfaEnrollAction(_prev: ActionState): Promise<ActionState> {
  try {
    await getPlatformActionContext({ allowAal1: true });
    const supabase = await createSupabaseServerClient();
    const { data: factors } = await supabase.auth.mfa.listFactors();
    const summary = summarizeMfaFactors(factors?.all ?? []);
    if (summary.verifiedTotpFactorId) return { status: "error", message: "Dvofaktorska prijava je već podešena. Unesite kod iz aplikacije." };
    for (const factorId of summary.unverifiedFactorIds) await supabase.auth.mfa.unenroll({ factorId });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Mediva ${new Date().toISOString().slice(0, 16)}` });
    if (error || !data) {
      console.error("[mfa] enroll failed", { code: error?.code, status: error?.status });
      return { status: "error", message: "Podešavanje nije uspelo. Proverite da je TOTP uključen u Supabase Auth podešavanjima." };
    }
    return { status: "success", data: { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret } };
  } catch (e) {
    return toActionError(e);
  }
}

export async function verifyMfaAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let enrolled = false;
  try {
    const p = await getPlatformActionContext({ allowAal1: true });
    const code = String(fd.get("code") ?? "").replace(/\s/g, "");
    if (!/^\d{6}$/.test(code)) return { status: "error", message: "Unesite 6 cifara iz aplikacije.", fieldErrors: { code: "6 cifara." } };
    const supabase = await createSupabaseServerClient();
    const { data: factors } = await supabase.auth.mfa.listFactors();
    const requested = String(fd.get("factorId") ?? "");
    const factor = factors?.totp[0] ?? factors?.all.find((f) => f.id === requested && f.factor_type === "totp" && f.status === "unverified");
    if (!factor) return { status: "error", message: "Dvofaktorska prijava nije podešena." };
    enrolled = factor.status === "unverified";
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    if (error) {
      if (error.status === 429) return { status: "error", message: "Previše pokušaja. Sačekajte malo." };
      return { status: "error", message: "Kod nije ispravan ili je istekao.", fieldErrors: { code: "Pogrešan kod." } };
    }
    if (enrolled) await auditSystem({ action: "platform.mfa_enrolled", actorUserId: p.userId, ip: p.ip, userAgent: p.userAgent });
  } catch (e) {
    return toActionError(e);
  }
  redirect("/platform");
}

// ── Passkeys for platform admins (the browser runs the WebAuthn prompt itself) ──

function ensurePasskeysEnabled(): void {
  if (!env.platformPasskeysEnabled) throw notFound("Passkey nije dostupan.");
}

function recordPasskeyAudit(p: PlatformContext): PasskeyAuditor {
  return (entry) => auditSystem({ ...entry, entityType: "mfa_factor", actorUserId: p.userId, ip: p.ip, userAgent: p.userAgent });
}

/** Checks the passkey name and clears unfinished enrollments; the browser then registers the passkey. */
export async function startPasskeyEnrollAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await getPlatformActionContext();
    ensurePasskeysEnabled();
    const mfa = supabaseMfaGateway(await createSupabaseServerClient());
    const { name } = await preparePasskeyEnrollment(mfa, formToObject(fd));
    return { status: "success", data: { name } };
  } catch (e) {
    return toActionError(e);
  }
}

/** After the browser registered the passkey: confirm it exists and record it in the audit log. */
export async function confirmPasskeyEnrollAction(name: string): Promise<ActionState> {
  try {
    const p = await getPlatformActionContext();
    ensurePasskeysEnabled();
    await confirmPasskeyEnrollment(supabaseMfaGateway(await createSupabaseServerClient()), name, recordPasskeyAudit(p));
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath("/platform/security");
  return { status: "success", message: "Passkey je dodat." };
}

export async function removePasskeyAction(factorId: string, _prev: ActionState): Promise<ActionState> {
  try {
    const p = await getPlatformActionContext();
    ensurePasskeysEnabled();
    await removePasskey(supabaseMfaGateway(await createSupabaseServerClient()), factorId, recordPasskeyAudit(p));
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath("/platform/security");
  return { status: "success", message: "Passkey je uklonjen." };
}

export async function setLeadStatusAction(leadId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = await getPlatformActionContext();
    await setLeadStatus(p, leadId, formToObject(fd));
    revalidatePath("/platform/leads");
    return { status: "success", message: "Sačuvano." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setUpgradeRequestStatusAction(id: string, status: "handled" | "dismissed"): Promise<void> {
  const p = await getPlatformActionContext();
  await setUpgradeRequestStatus(p, id, status);
  revalidatePath("/platform/growth");
}

/** Enter a clinic in support mode (reason required, time-limited, written to the clinic's audit log). */
export async function startSupportAction(tenantId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = await getPlatformActionContext();
    await startSupportSession(p, tenantId, formToObject(fd));
    const jar = await cookies();
    jar.set(ACTIVE_TENANT_COOKIE, tenantId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
    jar.delete(ACTIVE_LOCATION_COOKIE);
  } catch (e) {
    return toActionError(e);
  }
  redirect("/");
}
