import { Prisma } from "@prisma/client";
import { prisma } from "../db/client";
import { auditSystem } from "../audit";
import { AppError, conflict, forbidden, notFound } from "../errors";
import { parseInput } from "../validate";
import { createTenant } from "./tenants";
import type { IdentityAdmin } from "./staff";
import { sendPendingInvitation, type InviteResender } from "./invitations";
import { MODULES, MODULE_KEYS, isModuleKey, moduleStates, type ModuleKey } from "../modules";
import { onboardTenantSchema, tenantPlanSchema, tenantStatusSchema } from "@/lib/validation";
import type { TenantContext } from "../auth/context";
import { assertPermission } from "../auth/context";
import { audit } from "../audit";
import { LIMIT_KEYS, effectivePlan, subscriptionEntitlements } from "../plans";
import { getUsage } from "./usage";
import { trackEvent } from "../analytics";

/**
 * Platform operator (Mediva staff) operations. A platform admin manages clinics — onboarding, status,
 * plan and module availability — but gets NO access to clinic data: everything here reads only clinic
 * metadata and aggregate counts, never patient records.
 */
export interface PlatformContext {
  userId: string;
  userName: string;
  ip?: string | null;
  userAgent?: string | null;
}

/** Verify the platform role from the database (never from client input or a cookie). */
export async function platformContextFor(userId: string, meta: { ip?: string | null; userAgent?: string | null } = {}): Promise<PlatformContext> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, fullName: true, isPlatformAdmin: true } });
  if (!user?.isPlatformAdmin) throw forbidden();
  return { userId: user.id, userName: user.fullName, ip: meta.ip ?? null, userAgent: meta.userAgent ?? null };
}

const pAudit = (p: PlatformContext, e: Parameters<typeof auditSystem>[0]) =>
  auditSystem({ ...e, actorUserId: p.userId, ip: p.ip, userAgent: p.userAgent });

function monthStart(now: Date) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export async function listTenantsForPlatform(_p: PlatformContext, now = new Date()) {
  const [tenants, activity, ai] = await Promise.all([
    prisma.tenant.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true, name: true, slug: true, status: true, origin: true, createdAt: true, vertical: true,
        modules: true,
        subscription: true,
        _count: { select: { patients: true, memberships: { where: { status: { in: ["active", "invited"] } } } } },
      },
    }),
    // Last action by a person in the clinic (system jobs excluded).
    prisma.auditLog.groupBy({ by: ["tenantId"], where: { tenantId: { not: null }, actorUserId: { not: null } }, _max: { createdAt: true } }),
    prisma.aITranscription.groupBy({
      by: ["tenantId"], where: { createdAt: { gte: monthStart(now) }, status: "completed" }, _count: { _all: true }, _sum: { durationSec: true },
    }),
  ]);
  const lastActive = new Map(activity.map((a) => [a.tenantId!, a._max.createdAt]));
  const aiUse = new Map(ai.map((a) => [a.tenantId, { notes: a._count._all, minutes: Math.round((a._sum.durationSec ?? 0) / 60) }]));
  return tenants.map((t) => ({
    id: t.id, name: t.name, slug: t.slug, status: t.status, origin: t.origin, createdAt: t.createdAt,
    plan: effectivePlan(t.subscription, now),
    subscriptionStatus: t.subscription?.status ?? null,
    staff: t._count.memberships,
    patients: t._count.patients,
    lastActiveAt: lastActive.get(t.id) ?? null,
    aiThisMonth: aiUse.get(t.id) ?? { notes: 0, minutes: 0 },
    activeModules: moduleStates(t.vertical, t.modules, subscriptionEntitlements(t.subscription, now).modules).filter((m) => m.active).map((m) => m.module),
  }));
}

export async function getTenantForPlatform(_p: PlatformContext, tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      id: true, name: true, slug: true, status: true, statusReason: true, vertical: true, origin: true, termsVersion: true, termsAcceptedAt: true, createdAt: true,
      subscription: true,
      settings: { select: { timezone: true, address: true, phone: true, email: true, taxId: true, aiDictationEnabled: true } },
      modules: true,
      _count: { select: { patients: true, appointments: true } },
    },
  });
  if (!tenant) throw notFound("Ordinacija nije pronađena.");
  // Owners only (contact person for the clinic) — names/e-mails of staff, never patients.
  const owners = await prisma.membership.findMany({
    where: { tenantId, roles: { some: { role: { key: "owner" } } } },
    select: { id: true, status: true, user: { select: { fullName: true, email: true, lastLoginAt: true } } },
  });
  const staff = await prisma.membership.groupBy({ by: ["status"], where: { tenantId }, _count: { _all: true } });
  const history = await prisma.auditLog.findMany({
    where: { tenantId, action: { startsWith: "platform." } },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, action: true, metadata: true, createdAt: true, actorUserId: true },
  });
  const ent = subscriptionEntitlements(tenant.subscription);
  const [usage, upgradeRequests] = await Promise.all([
    getUsage(tenantId),
    prisma.upgradeRequest.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  return {
    tenant,
    entitlements: ent,
    usage,
    upgradeRequests,
    owners,
    staff: Object.fromEntries(staff.map((s) => [s.status, s._count._all])) as Partial<Record<string, number>>,
    modules: moduleStates(tenant.vertical, tenant.modules, ent.modules),
    history,
  };
}

function cleanModules(list: string[]): ModuleKey[] {
  const bad = list.filter((m) => !isModuleKey(m));
  if (bad.length) throw new AppError("VALIDATION", "Nepoznat modul.", { modules: "Nepoznat modul." });
  return [...new Set(list)] as ModuleKey[];
}

/**
 * Onboard a clinic: create it with defaults, set plan + available modules, and give the owner access.
 * A new owner gets an invitation e-mail (sets a password); an existing Mediva user simply gets access.
 */
export async function onboardTenant(p: PlatformContext, raw: unknown, idp: IdentityAdmin, appUrl: string) {
  const input = parseInput(onboardTenantSchema, raw);
  const available = cleanModules(input.modules);
  if (await prisma.tenant.findUnique({ where: { slug: input.slug }, select: { id: true } })) {
    throw new AppError("CONFLICT", "Ova oznaka je zauzeta.", { slug: "Oznaka je zauzeta." });
  }
  let user = await prisma.user.findUnique({ where: { email: input.ownerEmail } });
  const invited = !user;
  if (!user) {
    const { userId } = await idp.inviteUser(input.ownerEmail, `${appUrl}/auth/callback?next=/auth/set-password`, { full_name: input.ownerName });
    user = await prisma.user.upsert({
      where: { id: userId },
      create: { id: userId, email: input.ownerEmail, fullName: input.ownerName },
      update: {},
    });
  }
  const tenant = await createTenant({
    name: input.name,
    slug: input.slug,
    timezone: input.timezone,
    owner: { userId: user.id, email: input.ownerEmail, fullName: input.ownerName, title: input.ownerTitle ?? null, isProvider: input.ownerIsProvider },
    actorUserId: p.userId,
    plan: input.plan,
    vertical: input.vertical,
  });
  await prisma.$transaction([
    ...MODULE_KEYS.map((module) =>
      prisma.tenantModule.update({
        where: { tenantId_module: { tenantId: tenant.id, module } },
        data: { available: available.includes(module), updatedById: p.userId },
      }),
    ),
    // The owner becomes active after setting a password through the invitation link.
    ...(invited ? [prisma.membership.updateMany({ where: { tenantId: tenant.id, userId: user.id }, data: { status: "invited" } })] : []),
  ]);
  await pAudit(p, {
    action: "platform.tenant_created", tenantId: tenant.id, entityType: "Tenant", entityId: tenant.id,
    metadata: { plan: input.plan, vertical: input.vertical, modules: available, ownerInvited: invited },
  });
  return { tenant, invited };
}

/** Sends a new invitation link to a clinic owner who has not set a password yet. */
export async function resendOwnerInvitation(p: PlatformContext, tenantId: string, membershipId: string, sender: InviteResender, appUrl: string) {
  const member = await prisma.membership.findFirst({
    where: { id: membershipId, tenantId, roles: { some: { role: { key: "owner" } } } },
    select: { id: true, tenantId: true, status: true, user: { select: { email: true, fullName: true } } },
  });
  if (!member) throw notFound("Vlasnik nije pronađen.");
  await sendPendingInvitation(member, sender, appUrl);
  await pAudit(p, { action: "platform.owner_invite_resent", tenantId, entityType: "Membership", entityId: member.id });
}

export async function setTenantStatus(p: PlatformContext, tenantId: string, raw: unknown) {
  const input = parseInput(tenantStatusSchema, raw);
  const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { status: true } });
  if (!t) throw notFound("Ordinacija nije pronađena.");
  if (t.status === input.status) throw conflict(input.status === "active" ? "Ordinacija je već aktivna." : "Ordinacija je već suspendovana.");
  await prisma.tenant.update({
    where: { id: tenantId },
    data: { status: input.status, statusReason: input.status === "suspended" ? input.reason : null },
  });
  await pAudit(p, {
    action: "platform.tenant_status_changed", tenantId, entityType: "Tenant", entityId: tenantId,
    metadata: input.status === "suspended" ? { status: input.status, reason: input.reason } : { status: input.status },
  });
}

/**
 * Change the clinic's subscription (plan, status, period, per-clinic limit exceptions) and which modules the
 * platform makes available. Manual until a payment provider is integrated. Data is never touched: a lower plan
 * only blocks NEW usage above its limits.
 */
export async function setTenantPlan(p: PlatformContext, tenantId: string, raw: unknown) {
  const input = parseInput(tenantPlanSchema, raw);
  const available = cleanModules(input.modules);
  const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { id: true, subscription: true } });
  if (!t) throw notFound("Ordinacija nije pronađena.");
  const limits: Record<string, number | null> = {};
  for (const k of LIMIT_KEYS) {
    const v = input[`limit_${k}` as const];
    if (v !== undefined) limits[k] = v;
  }
  const date = (d: string | null) => (d ? new Date(`${d}T23:59:59Z`) : null);
  const data = {
    plan: input.plan,
    status: input.status,
    billingPeriod: input.billingPeriod,
    currentPeriodEnd: date(input.currentPeriodEnd),
    graceUntil: date(input.graceUntil),
    cancelledAt: input.status === "cancelled" ? (t.subscription?.cancelledAt ?? new Date()) : null,
    note: input.note,
    overrides: Object.keys(limits).length ? { limits } : Prisma.DbNull,
    updatedById: p.userId,
  };
  await prisma.$transaction([
    prisma.subscription.upsert({ where: { tenantId }, create: { tenantId, ...data }, update: data }),
    ...MODULE_KEYS.map((module) =>
      prisma.tenantModule.upsert({
        where: { tenantId_module: { tenantId, module } },
        create: { tenantId, module, available: available.includes(module), enabled: MODULES[module].defaultEnabled, updatedById: p.userId },
        update: { available: available.includes(module), updatedById: p.userId },
      }),
    ),
  ]);
  await pAudit(p, {
    action: "platform.tenant_plan_changed", tenantId, entityType: "Tenant", entityId: tenantId,
    metadata: { plan: input.plan, status: input.status, limits, modules: available },
  });
  if (t.subscription?.plan !== input.plan) {
    await trackEvent("plan_changed", { tenantId, userId: p.userId, props: { from: t.subscription?.plan ?? null, to: input.plan } });
  }
}

/** Upgrade requests from clinics (newest first). */
export async function listUpgradeRequests(_p: PlatformContext, status?: "open" | "handled" | "dismissed") {
  return prisma.upgradeRequest.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { tenant: { select: { id: true, name: true, subscription: { select: { plan: true } } } } },
  });
}

export async function setUpgradeRequestStatus(p: PlatformContext, id: string, status: "handled" | "dismissed") {
  const r = await prisma.upgradeRequest.findUnique({ where: { id }, select: { id: true, tenantId: true } });
  if (!r) throw notFound();
  await prisma.upgradeRequest.update({ where: { id }, data: { status, handledById: p.userId, handledAt: new Date() } });
  await pAudit(p, { action: "platform.upgrade_request_updated", tenantId: r.tenantId, entityType: "UpgradeRequest", entityId: id, metadata: { status } });
}

// ── Clinic side: the owner switches available modules on/off ──────────────────

/** Modules the clinic owner can switch (AI dictation has its own switch with the data-processing confirmation). */
export const OWNER_SWITCHABLE: ModuleKey[] = MODULE_KEYS.filter((k) => k !== "ai_dictation");

export async function getClinicModules(ctx: TenantContext) {
  assertPermission(ctx, "clinic.settings.manage");
  const [rows, sub] = await Promise.all([
    prisma.tenantModule.findMany({ where: { tenantId: ctx.tenantId } }),
    prisma.subscription.findUnique({ where: { tenantId: ctx.tenantId } }),
  ]);
  return moduleStates(ctx.vertical, rows, subscriptionEntitlements(sub).modules);
}

export async function setClinicModules(ctx: TenantContext, enabledList: string[]) {
  assertPermission(ctx, "clinic.settings.manage");
  const enabled = cleanModules(enabledList);
  const states = await getClinicModules(ctx);
  const changes = OWNER_SWITCHABLE.filter((k) => {
    const s = states.find((m) => m.module === k)!;
    return s.available && s.enabled !== enabled.includes(k);
  });
  if (changes.length === 0) return { changed: [] as ModuleKey[] };
  await prisma.$transaction(async (tx) => {
    for (const key of changes) {
      const s = states.find((m) => m.module === key)!;
      await tx.tenantModule.upsert({
        where: { tenantId_module: { tenantId: ctx.tenantId, module: key } },
        create: { tenantId: ctx.tenantId, module: key, available: s.available, enabled: enabled.includes(key), updatedById: ctx.userId },
        update: { enabled: enabled.includes(key), updatedById: ctx.userId },
      });
    }
    await audit(ctx, {
      action: "tenant.modules_changed", entityType: "Tenant", entityId: ctx.tenantId,
      metadata: { on: changes.filter((m) => enabled.includes(m)), off: changes.filter((m) => !enabled.includes(m)) },
    }, tx);
  });
  return { changed: changes };
}

/**
 * Activation funnel for the platform admin: how many clinics/accounts reached each step, which limits are hit,
 * and upgrade interest. Aggregates only (no names, no patient data).
 */
export async function getGrowthStats(_p: PlatformContext, days: number | null = 90, now = new Date()) {
  const since = days ? new Date(now.getTime() - days * 86_400_000) : undefined;
  const where = since ? { createdAt: { gte: since } } : {};
  const [byEvent, tenantsByEvent, limits, plans, origins] = await Promise.all([
    prisma.productEvent.groupBy({ by: ["event"], where, _count: { _all: true } }),
    prisma.productEvent.findMany({ where: { ...where, tenantId: { not: null } }, distinct: ["event", "tenantId"], select: { event: true } }),
    prisma.productEvent.findMany({ where: { ...where, event: { in: ["free_limit_reached", "upgrade_prompt_viewed", "upgrade_clicked"] } }, select: { event: true, props: true } }),
    prisma.subscription.groupBy({ by: ["plan"], _count: { _all: true } }),
    prisma.tenant.groupBy({ by: ["origin"], where: since ? { createdAt: { gte: since } } : {}, _count: { _all: true } }),
  ]);
  const clinics = new Map<string, number>();
  for (const e of tenantsByEvent) clinics.set(e.event, (clinics.get(e.event) ?? 0) + 1);
  const triggers = new Map<string, { reached: number; viewed: number; clicked: number }>();
  for (const e of limits) {
    const props = (e.props ?? {}) as { limit?: string; trigger?: string };
    const key = props.limit ?? props.trigger ?? "?";
    const row = triggers.get(key) ?? { reached: 0, viewed: 0, clicked: 0 };
    if (e.event === "free_limit_reached") row.reached++;
    else if (e.event === "upgrade_prompt_viewed") row.viewed++;
    else row.clicked++;
    triggers.set(key, row);
  }
  return {
    events: Object.fromEntries(byEvent.map((e) => [e.event, e._count._all])) as Record<string, number>,
    clinicsPerEvent: Object.fromEntries(clinics) as Record<string, number>,
    triggers: [...triggers.entries()].map(([trigger, v]) => ({ trigger, ...v })).sort((a, b) => b.reached + b.viewed - (a.reached + a.viewed)),
    plans: Object.fromEntries(plans.map((p) => [p.plan, p._count._all])) as Record<string, number>,
    origins: Object.fromEntries(origins.map((o) => [o.origin, o._count._all])) as Record<string, number>,
  };
}
