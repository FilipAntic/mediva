import { prisma } from "../db/client";
import { tenantDb } from "../db/tenant-db";
import { assertPermission, type TenantContext } from "../auth/context";
import { audit } from "../audit";
import { conflict } from "../errors";
import { parseInput } from "../validate";
import { upgradeRequestSchema } from "@/lib/validation";
import { PLANS, PLAN_KEYS, type PlanKey } from "../plans";
import { getUsage } from "./usage";
import { getGuideState, ONBOARDING_CHECKLIST_KEY } from "./guide";
import { trackEvent } from "../analytics";

/**
 * Clinic side of subscriptions: see the plan, usage and limits; ask for an upgrade.
 * Payments are NOT integrated — an upgrade request is handled by the Mediva team, who activate the plan
 * in the platform panel. Nothing here pretends a payment happened.
 */
export async function getPlanOverview(ctx: TenantContext) {
  const [sub, usage, openRequest] = await Promise.all([
    prisma.subscription.findUnique({ where: { tenantId: ctx.tenantId } }),
    getUsage(ctx.tenantId),
    tenantDb(ctx.tenantId).upgradeRequest.findFirst({ where: { status: "open" }, orderBy: { createdAt: "desc" } }),
  ]);
  return {
    plan: ctx.plan,
    planDef: PLANS[ctx.plan],
    limits: ctx.limits,
    lockedModules: [...ctx.lockedModules],
    subscription: sub && {
      plan: sub.plan as PlanKey,
      status: sub.status,
      currentPeriodEnd: sub.currentPeriodEnd,
      graceUntil: sub.graceUntil,
    },
    usage,
    openRequest,
    plans: PLAN_KEYS.map((k) => PLANS[k]),
  };
}

/** "Pređite na Pro": records the request for the Mediva team. Only people who manage the clinic can ask. */
export async function requestUpgrade(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "clinic.settings.manage");
  const input = parseInput(upgradeRequestSchema, raw);
  if (PLAN_KEYS.indexOf(input.plan) <= PLAN_KEYS.indexOf(ctx.plan)) throw conflict("Već koristite ovaj ili viši paket.");
  const db = tenantDb(ctx.tenantId);
  const open = await db.upgradeRequest.findFirst({ where: { status: "open" }, select: { id: true } });
  if (open) throw conflict("Zahtev je već poslat. Mediva tim će vam se javiti.");
  const r = await db.$transaction(async (tx) => {
    const created = await tx.upgradeRequest.create({
      data: { tenantId: ctx.tenantId, plan: input.plan, trigger: input.trigger, message: input.message, requestedById: ctx.userId },
    });
    await audit(ctx, { action: "subscription.upgrade_requested", entityType: "UpgradeRequest", entityId: created.id, metadata: { plan: input.plan, trigger: input.trigger } }, tx);
    return created;
  });
  await trackEvent("upgrade_requested", { tenantId: ctx.tenantId, userId: ctx.userId, props: { plan: input.plan, from: ctx.plan, trigger: input.trigger } });
  return r;
}

export interface OnboardingStep {
  key: string;
  label: string;
  done: boolean;
  href: string;
}

/**
 * Dashboard checklist for a new clinic or laboratory, computed from real data (nothing to tick manually).
 * Shown to people who manage a self-registered clinic during its first 60 days, until every step is done
 * or the member hides it. Not shown to platform support, which has no membership to remember the choice for.
 */
export async function getOnboardingChecklist(ctx: TenantContext, now = new Date()): Promise<OnboardingStep[] | null> {
  if (!ctx.permissions.has("clinic.settings.manage") || ctx.tenantOrigin !== "self_signup" || ctx.support) return null;
  const { seenItemKeys } = await getGuideState(ctx);
  if (seenItemKeys.has(ONBOARDING_CHECKLIST_KEY)) return null;
  const tenant = await prisma.tenant.findUnique({ where: { id: ctx.tenantId }, select: { createdAt: true, origin: true } });
  // Platform-onboarded clinics are set up together with the Mediva team; the checklist is for self-registration.
  if (!tenant || tenant.origin !== "self_signup" || now.getTime() - tenant.createdAt.getTime() > 60 * 86_400_000) return null;
  const steps = ctx.vertical === "laboratory" ? await laboratorySteps(ctx) : await dentalSteps(ctx);
  return steps.every((s) => s.done) ? null : steps;
}

async function dentalSteps(ctx: TenantContext): Promise<OnboardingStep[]> {
  const db = tenantDb(ctx.tenantId);
  const [setup, patients, appointments, members] = await Promise.all([
    prisma.productEvent.count({ where: { tenantId: ctx.tenantId, event: "onboarding_completed" } }),
    db.patient.count(),
    db.appointment.count(),
    db.membership.count(),
  ]);
  return [
    { key: "clinic", label: "Napravite ordinaciju", done: true, href: "/settings/clinic" },
    { key: "hours", label: "Podesite radno vreme", done: setup > 0, href: "/onboarding/setup" },
    { key: "patient", label: "Dodajte prvog pacijenta", done: patients > 0, href: "/patients/new" },
    { key: "appointment", label: "Zakažite prvi termin", done: appointments > 0, href: "/calendar" },
    { key: "team", label: "Pozovite člana tima (opciono)", done: members > 1, href: "/settings/staff" },
  ];
}

/** Prices come before the first protocol: a protocol keeps the price from the moment it is created. */
async function laboratorySteps(ctx: TenantContext): Promise<OnboardingStep[]> {
  const db = tenantDb(ctx.tenantId);
  const [pricedTests, patients, protocols, completedProtocols] = await Promise.all([
    db.labTestType.count({ where: { price: { not: null } } }),
    db.patient.count(),
    db.labProtocol.count(),
    db.labProtocol.count({ where: { status: "completed" } }),
  ]);
  return [
    { key: "laboratory", label: "Napravite laboratoriju", done: true, href: "/settings/clinic" },
    { key: "prices", label: "Unesite svoje cene", done: pricedTests > 0, href: "/lab/catalog" },
    { key: "patient", label: "Dodajte prvog pacijenta", done: patients > 0, href: "/patients/new" },
    { key: "protocol", label: "Napravite prvi protokol", done: protocols > 0, href: "/lab/new" },
    { key: "result", label: "Završite prvi nalaz", done: completedProtocols > 0, href: "/lab" },
  ];
}
