import { prisma } from "../db/client";
import type { TenantVertical } from "@prisma/client";
import { SYSTEM_ROLES_BY_VERTICAL, SYSTEM_ROLE_TEMPLATES, type SystemRoleKey } from "../auth/permissions";
import type { WorkingHours } from "@/lib/validation";
import { auditSystem } from "../audit";
import { DEFAULT_PROCEDURES } from "@/lib/dental";
import { seedLabCatalog } from "./lab/catalog";
import { MODULES, MODULE_KEYS } from "../modules";
import { DEFAULT_PLAN, type PlanKey } from "../plans";

export const DEFAULT_WORKING_HOURS: WorkingHours = {
  "1": [{ start: "08:00", end: "20:00" }],
  "2": [{ start: "08:00", end: "20:00" }],
  "3": [{ start: "08:00", end: "20:00" }],
  "4": [{ start: "08:00", end: "20:00" }],
  "5": [{ start: "08:00", end: "20:00" }],
  "6": [{ start: "08:00", end: "14:00" }],
  "7": [],
};

/** Scheduling categories only (not clinical codes). Clinics edit these in settings. */
export const DEFAULT_APPOINTMENT_TYPES = [
  { name: "Pregled", defaultDurationMin: 30, color: "#0ea5e9" },
  { name: "Kontrola", defaultDurationMin: 20, color: "#22c55e" },
  { name: "Popravka zuba", defaultDurationMin: 45, color: "#6366f1" },
  { name: "Lečenje kanala", defaultDurationMin: 60, color: "#f59e0b" },
  { name: "Vađenje zuba", defaultDurationMin: 30, color: "#ef4444" },
  { name: "Uklanjanje kamenca", defaultDurationMin: 45, color: "#14b8a6" },
];

export interface CreateTenantInput {
  name: string;
  slug: string;
  timezone?: string;
  owner: { userId: string; email: string; fullName: string; title?: string | null; isProvider?: boolean };
  actorUserId?: string | null;
  /** Commercial plan. New clinics start on Free unless the platform decides otherwise. */
  plan?: PlanKey;
  origin?: "platform" | "self_signup";
  /** Terms + data processing agreement version accepted by the owner (self-registration). */
  termsVersion?: string | null;
  /** Kind of institution; decides modules, system roles and dental defaults. Default: dental. */
  vertical?: TenantVertical;
}

/**
 * Create a clinic with default settings, system roles and an active owner membership.
 * Platform-level operation (used by the onboarding script, seed and tests).
 */
export async function createTenant(input: CreateTenantInput) {
  const vertical = input.vertical ?? "dental";
  const tenant = await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: {
        vertical,
        name: input.name,
        slug: input.slug,
        origin: input.origin ?? "platform",
        termsVersion: input.termsVersion ?? null,
        termsAcceptedAt: input.termsVersion ? new Date() : null,
      },
    });
    await tx.subscription.create({ data: { tenantId: tenant.id, plan: input.plan ?? DEFAULT_PLAN, status: "active" } });
    await tx.tenantSettings.create({
      data: { tenantId: tenant.id, timezone: input.timezone ?? process.env.DEFAULT_TIMEZONE ?? "Europe/Belgrade" },
    });
    const location = await tx.location.create({
      data: { tenantId: tenant.id, name: "Glavna lokacija", workingHours: DEFAULT_WORKING_HOURS, isPrimary: true },
    });

    const roleIds = {} as Record<SystemRoleKey, string>;
    for (const key of SYSTEM_ROLES_BY_VERTICAL[vertical]) {
      const tpl = SYSTEM_ROLE_TEMPLATES[key];
      const role = await tx.role.create({
        data: {
          tenantId: tenant.id,
          key,
          name: tpl.name,
          description: tpl.description,
          isSystem: true,
          permissions: { create: tpl.permissions.map((permission) => ({ permission })) },
        },
      });
      roleIds[key] = role.id;
    }

    await tx.user.upsert({
      where: { id: input.owner.userId },
      create: { id: input.owner.userId, email: input.owner.email.toLowerCase(), fullName: input.owner.fullName },
      update: {},
    });
    const membership = await tx.membership.create({
      data: { tenantId: tenant.id, userId: input.owner.userId, status: "active", title: input.owner.title ?? null },
    });
    await tx.membershipRole.create({ data: { tenantId: tenant.id, membershipId: membership.id, roleId: roleIds.owner } });
    if (input.owner.isProvider) {
      await tx.provider.create({
        data: {
          tenantId: tenant.id,
          membershipId: membership.id,
          displayName: [input.owner.title, input.owner.fullName].filter(Boolean).join(" "),
        },
      });
    }

    if (vertical === "dental") {
      await tx.appointmentType.createMany({ data: DEFAULT_APPOINTMENT_TYPES.map((t) => ({ ...t, tenantId: tenant.id })) });
      await tx.resource.create({ data: { tenantId: tenant.id, locationId: location.id, name: "Stolica 1", kind: "chair" } });
      await tx.procedure.createMany({ data: DEFAULT_PROCEDURES.map((p) => ({ ...p, tenantId: tenant.id })) });
    }
    if (vertical === "laboratory") await seedLabCatalog(tx, tenant.id);
    // Explicit module rows with catalog defaults (the platform can change availability afterwards).
    await tx.tenantModule.createMany({
      data: MODULE_KEYS.map((module) => ({ tenantId: tenant.id, module, available: MODULES[module].defaultAvailable, enabled: MODULES[module].defaultEnabled })),
    });
    return tenant;
  });

  await auditSystem({
    action: "tenant.created",
    tenantId: tenant.id,
    actorUserId: input.actorUserId ?? null,
    entityType: "Tenant",
    entityId: tenant.id,
    metadata: { vertical },
  });
  return tenant;
}
