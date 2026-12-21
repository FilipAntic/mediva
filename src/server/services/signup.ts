import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../db/client";
import { auditSystem } from "../audit";
import { AppError, conflict, forbidden } from "../errors";
import { parseInput } from "../validate";
import { signupSchema, clinicRegistrationSchema, onboardingSetupSchema } from "@/lib/validation";
import type { SignupVertical } from "@/lib/institution";
import { createTenant } from "./tenants";
import type { IdentityAdmin } from "./staff";
import { trackEvent } from "../analytics";
import { assertPermission, type TenantContext } from "../auth/context";
import { tenantDb } from "../db/tenant-db";
import { audit } from "../audit";
import type { WorkingHours } from "@/lib/validation";
import { env } from "../env";
import { createResendMailer, mailerConfigFromEnv, type Mailer } from "../email/mailer";
import { newClinicRegisteredEmail } from "../email/templates";

/**
 * Public self-registration (Free plan). Behind PUBLIC_SIGNUP_ENABLED.
 *
 * Step 1 (startSignup): name + e-mail. We create the identity through the existing invitation mechanism, so the
 *   person must open the link in their inbox (e-mail verified) and set a password there. Supabase's own public
 *   sign-up endpoint stays disabled. The response never reveals whether an e-mail is already registered.
 * Step 2 (registerClinic): a verified user without any clinic creates a dental clinic or a laboratory on Free and accepts
 *   the terms + data processing agreement (version recorded on the clinic).
 * Step 3 (saveOnboardingSetup, dental clinics only): working hours and chairs; everything else has sensible defaults.
 */
/**
 * perIpPerHour: attempts from one address. accountsPerHour: accounts created from all addresses together, so a bot
 * that rotates addresses cannot create accounts (and send invitation e-mails) without end. Real clinics register a
 * few times a day; when the cap is reached, sign-up pauses for everyone until the hour has passed.
 */
export const SIGNUP_LIMITS = { perIpPerHour: 5, accountsPerHour: 20 };
const SIGNUP_WINDOW_MS = 60 * 60 * 1000;

export async function startSignup(
  raw: unknown,
  deps: { idp: IdentityAdmin; appUrl: string; enabled: boolean; ip?: string | null; now?: Date },
): Promise<{ sent: boolean }> {
  if (!deps.enabled) throw forbidden("Registracija trenutno nije otvorena.");
  const input = parseInput(signupSchema, raw);
  if (input.website) return { sent: false }; // honeypot: bots get the same answer, nothing happens
  const now = deps.now ?? new Date();
  const since = new Date(now.getTime() - SIGNUP_WINDOW_MS);
  const ipHash = deps.ip ? createHash("sha256").update(`signup:${deps.ip}`).digest("hex").slice(0, 32) : null;
  if (ipHash) {
    const recent = await prisma.productEvent.count({
      where: { event: "signup_started", createdAt: { gte: since, lte: now }, props: { path: ["ipHash"], equals: ipHash } },
    });
    if (recent >= SIGNUP_LIMITS.perIpPerHour) throw new AppError("CONFLICT", "Previše pokušaja registracije. Pokušajte ponovo za sat vremena.");
  }
  await trackEvent("signup_started", { props: { ipHash, source: input.source ?? null }, at: now });

  // Existing account: same answer as a new one (no account enumeration); no e-mail is sent.
  const existing = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) return { sent: false };

  const accountsCreated = await prisma.productEvent.count({ where: { event: "signup_completed", createdAt: { gte: since, lte: now } } });
  if (accountsCreated >= SIGNUP_LIMITS.accountsPerHour) {
    console.warn("[signup] hourly account cap reached; sign-up paused", { accountsCreated });
    throw new AppError("CONFLICT", "Registracija je trenutno zauzeta. Pokušajte ponovo za sat vremena.");
  }

  const { userId } = await deps.idp.inviteUser(input.email, `${deps.appUrl}/auth/callback?next=/auth/set-password`, {
    signup: "true",
    full_name: input.fullName,
  });
  await prisma.user.upsert({ where: { id: userId }, create: { id: userId, email: input.email, fullName: input.fullName }, update: {} });
  await auditSystem({ action: "tenant.self_registered", actorUserId: userId, metadata: { step: "account" } });
  await trackEvent("signup_completed", { userId, at: now, props: { vertical: input.vertical, source: input.source ?? null } });
  return { sent: true };
}

/** The kind of institution chosen when signing up; a default for the next step, which may happen on another device. */
export async function getSignupVertical(userId: string): Promise<SignupVertical> {
  const event = await prisma.productEvent.findFirst({ where: { event: "signup_completed", userId }, orderBy: { createdAt: "desc" }, select: { props: true } });
  const props = event?.props as { vertical?: unknown } | null | undefined;
  return props?.vertical === "laboratory" ? "laboratory" : "dental";
}

/** May this user create a clinic through self-registration? (verified, no clinic yet) */
export async function canRegisterClinic(userId: string): Promise<boolean> {
  const memberships = await prisma.membership.count({ where: { userId } });
  return memberships === 0;
}

function slugify(name: string) {
  const base = name
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "dj")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, 30) || "ordinacija";
  return `${base}-${randomBytes(3).toString("hex")}`;
}

export async function registerClinic(userId: string, raw: unknown, opts: { enabled: boolean; termsVersion: string; mailer?: Mailer }) {
  if (!opts.enabled) throw forbidden("Registracija trenutno nije otvorena.");
  const input = parseInput(clinicRegistrationSchema, raw);
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw forbidden();
  // One self-registered clinic per account; staff of an existing clinic don't create new ones from here.
  if (!(await canRegisterClinic(userId))) throw conflict("Vaš nalog je već povezan sa ustanovom.");

  const isDental = input.vertical === "dental";
  const tenant = await createTenant({
    vertical: input.vertical,
    name: input.clinicName,
    slug: slugify(input.clinicName),
    plan: "free",
    origin: "self_signup",
    termsVersion: opts.termsVersion,
    owner: { userId, email: user.email, fullName: user.fullName, title: isDental ? input.title : null, isProvider: isDental && input.isProvider },
    actorUserId: userId,
  });
  await prisma.tenantSettings.update({
    where: { tenantId: tenant.id },
    data: { address: [input.address, input.city].filter(Boolean).join(", ") || null, phone: input.phone },
  });
  await prisma.location.updateMany({
    where: { tenantId: tenant.id, isPrimary: true },
    // A laboratory's location name is printed on every result, so it is the town, not "Glavna lokacija".
    data: { ...(isDental ? {} : { name: input.city }), address: [input.address, input.city].filter(Boolean).join(", ") || null, phone: input.phone },
  });
  await auditSystem({ action: "tenant.self_registered", tenantId: tenant.id, actorUserId: userId, entityType: "Tenant", entityId: tenant.id, metadata: { step: "clinic", termsVersion: opts.termsVersion } });
  await trackEvent("clinic_created", { tenantId: tenant.id, userId, props: { origin: "self_signup", vertical: input.vertical } });
  await notifyPlatformAdmins(opts.mailer ?? createResendMailer(mailerConfigFromEnv()), {
    tenantId: tenant.id, vertical: input.vertical, clinicName: input.clinicName, ownerName: user.fullName, ownerEmail: user.email, city: input.city ?? null,
  });
  return tenant;
}

/** Best effort: the clinic is already created, so a failed e-mail is logged, never thrown at the new customer. */
async function notifyPlatformAdmins(mailer: Mailer, input: { tenantId: string; vertical: SignupVertical; clinicName: string; ownerName: string; ownerEmail: string; city: string | null }) {
  if (!mailer.isConfigured()) return;
  const admins = await prisma.user.findMany({ where: { isPlatformAdmin: true }, select: { email: true } });
  if (admins.length === 0) return;
  const content = newClinicRegisteredEmail({ ...input, url: `${env.appUrl}/platform/tenants/${input.tenantId}` });
  const results = await Promise.allSettled(admins.map((a) => mailer.send(a.email, content)));
  const failed = results.filter((r) => r.status === "rejected").length;
  if (failed > 0) console.error("[email] new clinic e-mail failed", { tenantId: input.tenantId, failed, total: results.length });
}

const PRESETS: Record<string, WorkingHours> = {
  "08-16": { "1": [{ start: "08:00", end: "16:00" }], "2": [{ start: "08:00", end: "16:00" }], "3": [{ start: "08:00", end: "16:00" }], "4": [{ start: "08:00", end: "16:00" }], "5": [{ start: "08:00", end: "16:00" }], "6": [], "7": [] },
  "09-17": { "1": [{ start: "09:00", end: "17:00" }], "2": [{ start: "09:00", end: "17:00" }], "3": [{ start: "09:00", end: "17:00" }], "4": [{ start: "09:00", end: "17:00" }], "5": [{ start: "09:00", end: "17:00" }], "6": [], "7": [] },
  "08-20": { "1": [{ start: "08:00", end: "20:00" }], "2": [{ start: "08:00", end: "20:00" }], "3": [{ start: "08:00", end: "20:00" }], "4": [{ start: "08:00", end: "20:00" }], "5": [{ start: "08:00", end: "20:00" }], "6": [], "7": [] },
  shifts: { "1": [{ start: "08:00", end: "14:00" }], "2": [{ start: "14:00", end: "20:00" }], "3": [{ start: "08:00", end: "14:00" }], "4": [{ start: "14:00", end: "20:00" }], "5": [{ start: "08:00", end: "14:00" }], "6": [], "7": [] },
};
export const WORKING_HOUR_PRESETS = Object.keys(PRESETS);

/** Step 3: working hours of the main location, chairs and slot size. Every field has a default; skippable. */
export async function saveOnboardingSetup(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "clinic.settings.manage");
  const input = parseInput(onboardingSetupSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const hours = structuredClone(PRESETS[input.hours]);
  if (input.saturday) hours["6"] = [{ start: "08:00", end: "14:00" }];
  const primary = await db.location.findFirstOrThrow({ where: { isPrimary: true } });
  await db.$transaction(async (tx) => {
    await tx.location.update({ where: { id: primary.id }, data: { workingHours: hours } });
    await tx.tenantSettings.update({ where: { tenantId: ctx.tenantId }, data: { slotIntervalMin: input.slotIntervalMin } });
    const chairs = await tx.resource.count({ where: { locationId: primary.id, kind: "chair" } });
    for (let n = chairs + 1; n <= input.chairs; n++) {
      await tx.resource.create({ data: { tenantId: ctx.tenantId, locationId: primary.id, name: `Stolica ${n}`, kind: "chair" } });
    }
    await audit(ctx, { action: "location.updated", entityType: "Location", entityId: primary.id, metadata: { fields: ["workingHours"], via: "onboarding" } }, tx);
  });
  await trackEvent("onboarding_completed", { tenantId: ctx.tenantId, userId: ctx.userId });
}
