import type { TenantVertical } from "@prisma/client";
import type { Permission } from "./permissions";
import type { ModuleKey } from "../modules";
import { AppError, forbidden } from "../errors";
import type { Limits, PlanKey } from "../plans";
import { moduleOfPermission } from "../modules";

/**
 * Everything a service needs to act on behalf of a user inside one clinic.
 * Built on the server from the verified session — never from client input.
 */
export interface TenantContext {
  tenantId: string;
  tenantName: string;
  /** What kind of institution this is; decides which modules exist for it. */
  vertical: TenantVertical;
  userId: string;
  membershipId: string;
  userName: string;
  /** Role permissions minus those of inactive modules. */
  permissions: ReadonlySet<Permission>;
  /** Modules active for this clinic (in the plan AND platform-available AND owner-enabled). */
  modules: ReadonlySet<ModuleKey>;
  /** The plan in effect right now and its limits (null = no plan limit). */
  plan: PlanKey;
  limits: Readonly<Limits>;
  /** Modules the owner would use but the plan does not include (upgrade prompts; their records stay readable). */
  lockedModules: ReadonlySet<ModuleKey>;
  roleKeys: readonly string[];
  timezone: string;
  /** The location this user is working at (per-browser choice, defaults to the primary location). */
  locationId: string;
  /** Number of active locations — UI shows location choices only when > 1. */
  locationCount: number;
  /** Loaded with the context (no extra queries): platform role, active clinics count, how the clinic was created. */
  isPlatformAdmin: boolean;
  clinicCount: number;
  tenantOrigin: "platform" | "self_signup";
  /** Set when a Mediva platform admin works here in a support session (owner permissions, time-limited). */
  support: { expiresAt: Date; reason: string | null } | null;
  /** Request metadata for audit logs. */
  ip?: string | null;
  userAgent?: string | null;
}

export function can(ctx: TenantContext, permission: Permission): boolean {
  return ctx.permissions.has(permission);
}

export function assertPermission(ctx: TenantContext, ...permissions: Permission[]): void {
  for (const p of permissions) {
    if (!ctx.permissions.has(p)) {
      // Missing only because the plan doesn't include the module → a plan prompt, not "no permission".
      const mod = moduleOfPermission(p);
      if (mod && ctx.lockedModules.has(mod)) throw planFeatureLocked(mod, ctx.plan);
      throw forbidden();
    }
  }
}

export function hasModule(ctx: TenantContext, module: ModuleKey): boolean {
  return ctx.modules.has(module);
}

/** Error for a feature outside the clinic's plan (UI turns it into a contextual upgrade prompt). */
export function planFeatureLocked(module: ModuleKey, plan?: string) {
  return new AppError("PLAN_LIMIT", "Ova mogućnost nije uključena u paket vaše ordinacije.", undefined, { feature: module, plan });
}
