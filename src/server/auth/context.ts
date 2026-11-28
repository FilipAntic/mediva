import type { Permission } from "./permissions";
import type { ModuleKey } from "../modules";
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
  /** Role permissions minus those of inactive modules. */
  permissions: ReadonlySet<Permission>;
  /** Modules active for this clinic (platform-available AND owner-enabled). */
  modules: ReadonlySet<ModuleKey>;
  roleKeys: readonly string[];
  timezone: string;
  /** The location this user is working at (per-browser choice, defaults to the primary location). */
  locationId: string;
  /** Number of active locations — UI shows location choices only when > 1. */
  locationCount: number;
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

export function hasModule(ctx: TenantContext, module: ModuleKey): boolean {
  return ctx.modules.has(module);
}
