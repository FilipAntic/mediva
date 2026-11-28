import { prisma } from "../db/client";
import { auditSystem } from "../audit";
import { AppError, conflict, forbidden, notFound } from "../errors";
import { parseInput } from "../validate";
import { createTenant } from "./tenants";
import type { IdentityAdmin } from "./staff";
import { MODULES, MODULE_KEYS, isModuleKey, moduleStates, type ModuleKey } from "../modules";
import { onboardTenantSchema, tenantPlanSchema, tenantStatusSchema } from "@/lib/validation";
import type { TenantContext } from "../auth/context";
import { assertPermission } from "../auth/context";
import { audit } from "../audit";

/**
 * Platform operator (MEDORA staff) operations. A platform admin manages clinics — onboarding, status,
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
        id: true, name: true, slug: true, status: true, plan: true, createdAt: true,
        modules: true,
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
    id: t.id, name: t.name, slug: t.slug, status: t.status, plan: t.plan, createdAt: t.createdAt,
    staff: t._count.memberships,
    patients: t._count.patients,
    lastActiveAt: lastActive.get(t.id) ?? null,
    aiThisMonth: aiUse.get(t.id) ?? { notes: 0, minutes: 0 },
    activeModules: moduleStates(t.modules).filter((m) => m.active).map((m) => m.module),
  }));
}

export async function getTenantForPlatform(_p: PlatformContext, tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      id: true, name: true, slug: true, status: true, statusReason: true, plan: true, createdAt: true,
      settings: { select: { timezone: true, address: true, phone: true, email: true, taxId: true, aiDictationEnabled: true } },
      modules: true,
      _count: { select: { patients: true, appointments: true } },
    },
  });
  if (!tenant) throw notFound("Ordinacija nije pronađena.");
  // Owners only (contact person for the clinic) — names/e-mails of staff, never patients.
  const owners = await prisma.membership.findMany({
    where: { tenantId, roles: { some: { role: { key: "owner" } } } },
    select: { status: true, user: { select: { fullName: true, email: true, lastLoginAt: true } } },
  });
  const staff = await prisma.membership.groupBy({ by: ["status"], where: { tenantId }, _count: { _all: true } });
  const history = await prisma.auditLog.findMany({
    where: { tenantId, action: { startsWith: "platform." } },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, action: true, metadata: true, createdAt: true, actorUserId: true },
  });
  return {
    tenant,
    owners,
    staff: Object.fromEntries(staff.map((s) => [s.status, s._count._all])) as Partial<Record<string, number>>,
    modules: moduleStates(tenant.modules),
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
 * A new owner gets an invitation e-mail (sets a password); an existing MEDORA user simply gets access.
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
    const { userId } = await idp.inviteUser(input.ownerEmail, `${appUrl}/auth/callback?next=/auth/set-password`);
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
  });
  await prisma.$transaction([
    prisma.tenant.update({ where: { id: tenant.id }, data: { plan: input.plan ?? null } }),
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
    metadata: { plan: input.plan ?? null, modules: available, ownerInvited: invited },
  });
  return { tenant, invited };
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

/** Plan label + which modules the clinic may use. The owner's own on/off choices are kept. */
export async function setTenantPlan(p: PlatformContext, tenantId: string, raw: unknown) {
  const input = parseInput(tenantPlanSchema, raw);
  const available = cleanModules(input.modules);
  const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { id: true } });
  if (!t) throw notFound("Ordinacija nije pronađena.");
  await prisma.$transaction([
    prisma.tenant.update({ where: { id: tenantId }, data: { plan: input.plan ?? null } }),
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
    metadata: { plan: input.plan ?? null, modules: available },
  });
}

// ── Clinic side: the owner switches available modules on/off ──────────────────

/** Modules the clinic owner can switch (AI dictation has its own switch with the data-processing confirmation). */
export const OWNER_SWITCHABLE: ModuleKey[] = MODULE_KEYS.filter((k) => k !== "ai_dictation");

export async function getClinicModules(ctx: TenantContext) {
  assertPermission(ctx, "clinic.settings.manage");
  return moduleStates(await prisma.tenantModule.findMany({ where: { tenantId: ctx.tenantId } }));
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
