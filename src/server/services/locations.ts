import { tenantDb } from "../db/tenant-db";
import { assertPermission, type TenantContext } from "../auth/context";
import { audit, changedFields } from "../audit";
import { AppError, conflict, notFound, validationError } from "../errors";
import { parseInput } from "../validate";
import { locationSchema, workingHoursSchema, type WorkingHours } from "@/lib/validation";
import { assertWithinLimit } from "./usage";

/**
 * Locations (offices / business premises). Every clinic has exactly one primary location (DB: partial unique
 * index + CHECK primary ⇒ active). Patients and their records are shared; chairs, working hours, appointments,
 * visits and payments belong to a location.
 */

/** Active locations for selectors (any member may see where the clinic works). */
export async function listActiveLocations(ctx: TenantContext) {
  return tenantDb(ctx.tenantId).location.findMany({
    where: { active: true },
    select: { id: true, name: true, isPrimary: true },
    orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
  });
}

export async function listLocations(ctx: TenantContext) {
  assertPermission(ctx, "clinic.settings.manage");
  const rows = await tenantDb(ctx.tenantId).location.findMany({
    orderBy: [{ active: "desc" }, { isPrimary: "desc" }, { name: "asc" }],
    include: { _count: { select: { resources: { where: { active: true } } } } },
  });
  return rows.map((l) => ({ ...l, workingHours: workingHoursSchema.parse(l.workingHours) }));
}

/** A location's hours (used by scheduling). Throws for a location of another clinic. */
export async function getLocation(ctx: TenantContext, locationId: string) {
  const l = await tenantDb(ctx.tenantId).location.findUnique({ where: { id: locationId } });
  if (!l) throw notFound("Lokacija nije pronađena.");
  return { ...l, workingHours: workingHoursSchema.parse(l.workingHours) as WorkingHours };
}

/**
 * Resolve the location for a new record: explicit choice (must be active, of this clinic) or the user's
 * current location. `allowInactiveId` lets an edited record keep its (now inactive) location.
 */
export async function resolveLocationId(ctx: TenantContext, requested: string | null | undefined, allowInactiveId?: string) {
  const id = requested || ctx.locationId;
  const l = id ? await tenantDb(ctx.tenantId).location.findUnique({ where: { id }, select: { id: true, active: true } }) : null;
  if (!l) throw validationError({ locationId: "Lokacija nije pronađena." });
  if (!l.active && l.id !== allowInactiveId) throw validationError({ locationId: "Lokacija nije aktivna." });
  return l.id;
}

function isUnique(e: unknown) {
  return (e as { code?: string })?.code === "P2002";
}

export async function saveLocation(ctx: TenantContext, id: string | null, raw: unknown) {
  assertPermission(ctx, "clinic.settings.manage");
  const input = parseInput(locationSchema, raw);
  const db = tenantDb(ctx.tenantId);
  try {
    if (!id) {
      const created = await db.$transaction(async (tx) => {
        await assertWithinLimit(tx, ctx, "locations");
        const l = await tx.location.create({ data: { tenantId: ctx.tenantId, ...input } });
        await audit(ctx, { action: "location.created", entityType: "Location", entityId: l.id }, tx);
        return l;
      });
      return created;
    }
    const before = await db.location.findUnique({ where: { id } });
    if (!before) throw notFound("Lokacija nije pronađena.");
    const fields = changedFields(before, { name: input.name, address: input.address, phone: input.phone });
    if (JSON.stringify(before.workingHours) !== JSON.stringify(input.workingHours)) fields.push("workingHours");
    return await db.$transaction(async (tx) => {
      const l = await tx.location.update({ where: { id }, data: input });
      if (fields.length) await audit(ctx, { action: "location.updated", entityType: "Location", entityId: id, metadata: { fields } }, tx);
      return l;
    });
  } catch (e) {
    if (isUnique(e)) throw validationError({ name: "Lokacija sa ovim nazivom već postoji." });
    throw e;
  }
}

/** Deactivate / reactivate. The primary location cannot be deactivated; nor one with upcoming appointments. */
export async function setLocationActive(ctx: TenantContext, id: string, active: boolean, now = new Date()) {
  assertPermission(ctx, "clinic.settings.manage");
  const db = tenantDb(ctx.tenantId);
  const l = await db.location.findUnique({ where: { id } });
  if (!l) throw notFound("Lokacija nije pronađena.");
  if (l.active === active) return l;
  if (!active) {
    if (l.isPrimary) throw conflict("Glavna lokacija se ne može deaktivirati. Prvo označite drugu lokaciju kao glavnu.");
    const upcoming = await db.appointment.count({
      where: { locationId: id, startsAt: { gte: now }, status: { in: ["scheduled", "confirmed", "arrived", "in_progress"] } },
    });
    if (upcoming > 0) {
      throw new AppError("CONFLICT", `Lokacija ima ${upcoming} zakazanih termina u budućnosti. Premestite ih ili otkažite pre deaktivacije.`);
    }
  }
  return db.$transaction(async (tx) => {
    if (active) await assertWithinLimit(tx, ctx, "locations");
    const updated = await tx.location.update({ where: { id }, data: { active } });
    await audit(ctx, { action: "location.status_changed", entityType: "Location", entityId: id, metadata: { active } }, tx);
    return updated;
  });
}

export async function setPrimaryLocation(ctx: TenantContext, id: string) {
  assertPermission(ctx, "clinic.settings.manage");
  const db = tenantDb(ctx.tenantId);
  const l = await db.location.findUnique({ where: { id } });
  if (!l) throw notFound("Lokacija nije pronađena.");
  if (!l.active) throw conflict("Neaktivna lokacija ne može biti glavna.");
  if (l.isPrimary) return;
  await db.$transaction(async (tx) => {
    await tx.location.updateMany({ where: { isPrimary: true }, data: { isPrimary: false } });
    await tx.location.update({ where: { id }, data: { isPrimary: true } });
    await audit(ctx, { action: "location.primary_changed", entityType: "Location", entityId: id }, tx);
  });
}
