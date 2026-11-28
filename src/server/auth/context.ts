import type { Permission } from "./permissions";
import { forbidden } from "../errors";

/**
 * Everything a service needs to act on behalf of a user inside one clinic.
 * Built on the server from the verified session — never from client input.
 */
export interface TenantContext {
  tenantId: string;
  tenantName: string;
  userId: string;
  membershipId: string;
  userName: string;
  permissions: ReadonlySet<Permission>;
  roleKeys: readonly string[];
  timezone: string;
  /** Request metadata for audit logs. */
  ip?: string | null;
  userAgent?: string | null;
}

export function can(ctx: TenantContext, permission: Permission): boolean {
  return ctx.permissions.has(permission);
}

export function assertPermission(ctx: TenantContext, ...permissions: Permission[]): void {
  for (const p of permissions) {
    if (!ctx.permissions.has(p)) throw forbidden();
  }
}
