import { prisma } from "../db/client";
import { isPermission, type Permission } from "./permissions";
import type { TenantContext } from "./context";
import { activeModules, blockedPermissions } from "../modules";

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
export async function resolveTenantContext(
  userId: string,
  preferredTenantId: string | null,
  request: { ip?: string | null; userAgent?: string | null } = {},
  preferredLocationId: string | null = null,
): Promise<ContextResolution> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      memberships: {
        where: { status: "active", tenant: { status: "active" } },
        include: {
          tenant: {
            include: {
              settings: { select: { timezone: true } },
              modules: true,
              locations: { where: { active: true }, select: { id: true, isPrimary: true }, orderBy: [{ isPrimary: "desc" }, { name: "asc" }] },
            },
          },
          roles: { include: { role: { include: { permissions: true } } } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!user || user.memberships.length === 0) return { kind: "no_access" };

  const membership =
    user.memberships.find((m) => m.tenantId === preferredTenantId) ??
    (user.memberships.length === 1 ? user.memberships[0] : null);
  if (!membership) {
    return { kind: "choose", memberships: user.memberships.map((m) => ({ tenantId: m.tenantId, tenantName: m.tenant.name })) };
  }

  const modules = activeModules(membership.tenant.modules);
  const blocked = blockedPermissions(modules);
  const permissions = new Set<Permission>();
  for (const mr of membership.roles) {
    for (const rp of mr.role.permissions) if (isPermission(rp.permission) && !blocked.has(rp.permission)) permissions.add(rp.permission);
  }

  return {
    kind: "ok",
    ctx: {
      tenantId: membership.tenantId,
      tenantName: membership.tenant.name,
      userId: user.id,
      userName: user.fullName,
      membershipId: membership.id,
      permissions,
      modules,
      roleKeys: membership.roles.map((r) => r.role.key),
      timezone: membership.tenant.settings?.timezone ?? "Europe/Belgrade",
      locationId:
        membership.tenant.locations.find((l) => l.id === preferredLocationId)?.id ??
        membership.tenant.locations[0]?.id ??
        "",
      locationCount: membership.tenant.locations.length,
      ip: request.ip ?? null,
      userAgent: request.userAgent ?? null,
    },
  };
}
