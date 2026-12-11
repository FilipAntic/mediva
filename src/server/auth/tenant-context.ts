import type { Prisma } from "@prisma/client";
import { prisma } from "../db/client";
import { ALL_PERMISSIONS, isPermission, type Permission } from "./permissions";
import { SUPPORT_MEMBERSHIP_ID, findActiveSupportSession } from "../services/platform-support";
import type { TenantContext } from "./context";
import { blockedPermissions, moduleStates } from "../modules";
import { RETAINED_READS, subscriptionEntitlements } from "../plans";

export interface MembershipSummary {
  tenantId: string;
  tenantName: string;
}

export type ContextResolution =
  | { kind: "ok"; ctx: TenantContext }
  | { kind: "no_access" }
  | { kind: "choose"; memberships: MembershipSummary[] };

/**
 * Resolve which clinic the user is acting in and what they may do there.
 * Pure DB logic (no cookies) so it can be tested directly.
 * Only ACTIVE memberships in ACTIVE tenants count. Platform admins get no implicit access.
 */
type TenantWithContextData = Prisma.TenantGetPayload<{ include: typeof TENANT_INCLUDE }>;

const TENANT_INCLUDE = {
  settings: { select: { timezone: true } },
  modules: true,
  subscription: true,
  locations: { where: { active: true }, select: { id: true, isPrimary: true }, orderBy: [{ isPrimary: "desc" }, { name: "asc" }] },
} satisfies Prisma.TenantInclude;

interface ContextInput {
  user: { id: string; fullName: string; isPlatformAdmin: boolean };
  tenant: TenantWithContextData;
  rolePermissions: readonly string[];
  roleKeys: readonly string[];
  membershipId: string;
  clinicCount: number;
  request: { ip?: string | null; userAgent?: string | null };
  preferredLocationId: string | null;
  support: TenantContext["support"];
}

/** What this person may do in this clinic: role permissions minus those of inactive modules. */
function buildContext(input: ContextInput): TenantContext {
  const { tenant } = input;
  const ent = subscriptionEntitlements(tenant.subscription);
  const states = moduleStates(tenant.vertical, tenant.modules, ent.modules);
  const modules = new Set(states.filter((m) => m.active).map((m) => m.module));
  const lockedModules = new Set(states.filter((m) => m.lockedByPlan).map((m) => m.module));
  const keep = new Set([...lockedModules].flatMap((m) => RETAINED_READS[m] ?? []));
  const blocked = blockedPermissions(modules, keep);
  const permissions = new Set<Permission>();
  for (const p of input.rolePermissions) if (isPermission(p) && !blocked.has(p)) permissions.add(p);
  return {
    tenantId: tenant.id,
    tenantName: tenant.name,
    vertical: tenant.vertical,
    userId: input.user.id,
    userName: input.user.fullName,
    membershipId: input.membershipId,
    permissions,
    modules,
    plan: ent.plan,
    limits: ent.limits,
    lockedModules,
    roleKeys: input.roleKeys,
    timezone: tenant.settings?.timezone ?? "Europe/Belgrade",
    locationId: tenant.locations.find((l) => l.id === input.preferredLocationId)?.id ?? tenant.locations[0]?.id ?? "",
    locationCount: tenant.locations.length,
    isPlatformAdmin: input.user.isPlatformAdmin,
    clinicCount: input.clinicCount,
    tenantOrigin: tenant.origin,
    support: input.support,
    ip: input.request.ip ?? null,
    userAgent: input.request.userAgent ?? null,
  };
}

/**
 * A platform admin with a running support session in the preferred clinic works there with the owner's
 * permissions. Only with a verified second factor (`supportAllowed`, checked by the caller from the session).
 */
async function supportContext(
  user: { id: string; fullName: string; isPlatformAdmin: boolean },
  tenantId: string,
  input: { request: ContextInput["request"]; preferredLocationId: string | null; clinicCount: number; now: Date },
): Promise<TenantContext | null> {
  const session = await findActiveSupportSession(user.id, tenantId, input.now);
  if (!session) return null;
  const tenant = await prisma.tenant.findFirst({ where: { id: tenantId, status: "active" }, include: TENANT_INCLUDE });
  if (!tenant) return null;
  return buildContext({
    user, tenant, rolePermissions: ALL_PERMISSIONS, roleKeys: ["owner"], membershipId: SUPPORT_MEMBERSHIP_ID,
    clinicCount: input.clinicCount, request: input.request, preferredLocationId: input.preferredLocationId,
    support: { expiresAt: session.expiresAt, reason: session.reason },
  });
}

/**
 * Resolve which clinic the user is acting in and what they may do there.
 * Pure DB logic (no cookies) so it can be tested directly.
 * Only ACTIVE memberships in ACTIVE tenants count. Platform admins get no implicit access: only a running,
 * audited support session (see platform-support.ts) lets them into a clinic they are not a member of.
 */
export async function resolveTenantContext(
  userId: string,
  preferredTenantId: string | null,
  request: { ip?: string | null; userAgent?: string | null; supportAllowed?: boolean } = {},
  preferredLocationId: string | null = null,
  now = new Date(),
): Promise<ContextResolution> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      memberships: {
        where: { status: "active", tenant: { status: "active" } },
        include: {
          tenant: { include: TENANT_INCLUDE },
          roles: { include: { role: { include: { permissions: true } } } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!user) return { kind: "no_access" };
  const clinicCount = user.memberships.length;

  if (preferredTenantId && user.isPlatformAdmin && request.supportAllowed && !user.memberships.some((m) => m.tenantId === preferredTenantId)) {
    const ctx = await supportContext(user, preferredTenantId, { request, preferredLocationId, clinicCount, now });
    if (ctx) return { kind: "ok", ctx };
  }
  if (user.memberships.length === 0) return { kind: "no_access" };

  const membership =
    user.memberships.find((m) => m.tenantId === preferredTenantId) ??
    (user.memberships.length === 1 ? user.memberships[0] : null);
  if (!membership) {
    return { kind: "choose", memberships: user.memberships.map((m) => ({ tenantId: m.tenantId, tenantName: m.tenant.name })) };
  }

  return {
    kind: "ok",
    ctx: buildContext({
      user, tenant: membership.tenant,
      rolePermissions: membership.roles.flatMap((mr) => mr.role.permissions.map((rp) => rp.permission)),
      roleKeys: membership.roles.map((r) => r.role.key),
      membershipId: membership.id,
      clinicCount, request, preferredLocationId, support: null,
    }),
  };
}
