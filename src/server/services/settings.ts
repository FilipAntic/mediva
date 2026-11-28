import { prisma } from "../db/client";
import { tenantDb } from "../db/tenant-db";
import { assertPermission, type TenantContext } from "../auth/context";
import { audit, changedFields } from "../audit";
import { notFound, validationError } from "../errors";
import { parseInput } from "../validate";
import {
  appointmentTypeSchema,
  clinicSettingsSchema,
  providerSchema,
  resourceSchema,
  workingHoursSchema,
} from "@/lib/validation";

export async function getClinicSettings(ctx: TenantContext) {
  assertPermission(ctx, "clinic.settings.manage");
  const [tenant, settings] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: ctx.tenantId } }),
    tenantDb(ctx.tenantId).tenantSettings.findUnique({ where: { tenantId: ctx.tenantId } }),
  ]);
  if (!tenant || !settings) throw notFound();
  return { tenant, settings: { ...settings, workingHours: workingHoursSchema.parse(settings.workingHours) } };
}

export async function updateClinicSettings(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "clinic.settings.manage");
  const { name, ...input } = parseInput(clinicSettingsSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const before = await db.tenantSettings.findUnique({ where: { tenantId: ctx.tenantId } });
  if (!before) throw notFound();
  const fields = changedFields(before, { ...input, workingHours: undefined }).filter((f) => f !== "workingHours");
  if (JSON.stringify(before.workingHours) !== JSON.stringify(input.workingHours)) fields.push("workingHours");

  await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: ctx.tenantId } });
    if (tenant.name !== name) {
      await tx.tenant.update({ where: { id: ctx.tenantId }, data: { name } });
      fields.push("name");
    }
    await tx.tenantSettings.update({ where: { tenantId: ctx.tenantId }, data: input });
    await audit(ctx, { action: "tenant.settings_updated", entityType: "Tenant", entityId: ctx.tenantId, metadata: { fields } }, tx);
  });
}

// ── Scheduling configuration ─────────────────────────────────────────────────

export async function listScheduleConfig(ctx: TenantContext) {
  assertPermission(ctx, "schedule.configure");
  const db = tenantDb(ctx.tenantId);
  const [providers, resources, types] = await Promise.all([
    db.provider.findMany({ orderBy: { displayName: "asc" }, include: { membership: { select: { id: true, status: true } } } }),
    db.resource.findMany({ orderBy: { name: "asc" } }),
    db.appointmentType.findMany({ orderBy: { name: "asc" } }),
  ]);
  return { providers, resources, types };
}

function isUnique(e: unknown) {
  return (e as { code?: string })?.code === "P2002";
}

export async function saveProvider(ctx: TenantContext, id: string | null, raw: unknown) {
  assertPermission(ctx, "schedule.configure");
  const input = parseInput(providerSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const provider = id
    ? await db.provider.update({ where: { id }, data: input }).catch((e) => {
        if ((e as { code?: string }).code === "P2025") throw notFound();
        throw e;
      })
    : await db.provider.create({ data: { ...input, tenantId: ctx.tenantId } });
  await audit(ctx, { action: "schedule.provider_saved", entityType: "Provider", entityId: provider.id });
  return provider;
}

export async function saveResource(ctx: TenantContext, id: string | null, raw: unknown) {
  assertPermission(ctx, "schedule.configure");
  const input = parseInput(resourceSchema, raw);
  const db = tenantDb(ctx.tenantId);
  try {
    const r = id
      ? await db.resource.update({ where: { id }, data: input })
      : await db.resource.create({ data: { ...input, tenantId: ctx.tenantId } });
    await audit(ctx, { action: "schedule.resource_saved", entityType: "Resource", entityId: r.id });
    return r;
  } catch (e) {
    if (isUnique(e)) throw parseInputError("name", "Naziv već postoji.");
    if ((e as { code?: string }).code === "P2025") throw notFound();
    throw e;
  }
}

export async function saveAppointmentType(ctx: TenantContext, id: string | null, raw: unknown) {
  assertPermission(ctx, "schedule.configure");
  const input = parseInput(appointmentTypeSchema, raw);
  const db = tenantDb(ctx.tenantId);
  try {
    const t = id
      ? await db.appointmentType.update({ where: { id }, data: input })
      : await db.appointmentType.create({ data: { ...input, tenantId: ctx.tenantId } });
    await audit(ctx, { action: "schedule.type_saved", entityType: "AppointmentType", entityId: t.id });
    return t;
  } catch (e) {
    if (isUnique(e)) throw parseInputError("name", "Naziv već postoji.");
    if ((e as { code?: string }).code === "P2025") throw notFound();
    throw e;
  }
}

function parseInputError(field: string, message: string) {
  return validationError({ [field]: message });
}
