import type { Appointment, Prisma } from "@prisma/client";
import { tenantDb, type TenantTx } from "../../db/tenant-db";
import { assertPermission, type TenantContext } from "../../auth/context";
import { audit, changedFields } from "../../audit";
import { AppError, conflict, notFound, validationError } from "../../errors";
import { parseInput } from "../../validate";
import {
  appointmentInputSchema,
  appointmentStatusChangeSchema,
  isoDate as isoDateSchema,
  type AppointmentStatusValue,
} from "@/lib/validation";
import { addDays, dayRangeUtc, todayIn, utcToZoned, zonedToUtc } from "@/lib/dates";
import {
  availableSlots,
  canTransition,
  EDITABLE_STATUSES,
  findConflicts,
  isWithinWorkingHours,
  type Conflict,
} from "./rules";
import { z } from "zod";
import { getLocation, resolveLocationId } from "../locations";
import { trackFirst } from "../../analytics";
import { queueCalendarSync } from "../google-calendar-sync";

const NON_BLOCKING: AppointmentStatusValue[] = ["cancelled", "no_show"];

export const APPOINTMENT_INCLUDE = {
  patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true, phone: true } },
  provider: { select: { id: true, displayName: true, color: true } },
  resource: { select: { id: true, name: true } },
  location: { select: { id: true, name: true } },
  appointmentType: { select: { id: true, name: true, color: true } },
} satisfies Prisma.AppointmentInclude;

export type AppointmentWithRelations = Prisma.AppointmentGetPayload<{ include: typeof APPOINTMENT_INCLUDE }>;

async function getSettings(ctx: TenantContext) {
  const s = await tenantDb(ctx.tenantId).tenantSettings.findUnique({ where: { tenantId: ctx.tenantId } });
  if (!s) throw new Error("Tenant settings missing");
  return s;
}

/**
 * Where an appointment takes place: the chair's location if a chair is chosen (an explicit, different
 * location is rejected), otherwise the chosen location or the user's current one.
 */
async function pickLocation(ctx: TenantContext, requested: string | null, resourceLocationId: string | null, keepInactiveId?: string) {
  if (resourceLocationId) {
    if (requested && requested !== resourceLocationId) throw validationError({ resourceId: "Izabrana stolica/prostorija je na drugoj lokaciji." });
    return resolveLocationId(ctx, resourceLocationId, keepInactiveId);
  }
  return resolveLocationId(ctx, requested, keepInactiveId);
}

/** Serialize concurrent bookings for the same provider/resource inside a transaction. */
async function lockScheduleKeys(tx: TenantTx, tenantId: string, keys: string[]) {
  for (const key of [...new Set(keys)].sort()) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${tenantId}:${key}`}, 0))`;
  }
}

async function loadConflicts(
  tx: TenantTx,
  candidate: { id?: string; providerId: string; resourceId: string | null; start: Date; end: Date },
): Promise<Conflict[]> {
  const existing = await tx.appointment.findMany({
    where: {
      id: candidate.id ? { not: candidate.id } : undefined,
      status: { notIn: NON_BLOCKING },
      startsAt: { lt: candidate.end },
      endsAt: { gt: candidate.start },
      OR: [{ providerId: candidate.providerId }, ...(candidate.resourceId ? [{ resourceId: candidate.resourceId }] : [])],
    },
    select: { id: true, providerId: true, resourceId: true, status: true, startsAt: true, endsAt: true },
  });
  return findConflicts(
    candidate,
    existing.map((e) => ({ ...e, start: e.startsAt, end: e.endsAt })),
  );
}

function conflictError(conflicts: Conflict[], canOverride: boolean) {
  const byProvider = conflicts.some((c) => c.reason === "provider");
  return conflict(
    byProvider
      ? "Doktor već ima termin u izabranom vremenu."
      : "Izabrana stolica/prostorija je zauzeta u izabranom vremenu.",
    { conflicts, canOverride },
  );
}

function isExclusionViolation(e: unknown): boolean {
  const msg = String((e as Error)?.message ?? "");
  return msg.includes("23P01") || msg.includes("Appointment_no_provider_overlap") || msg.includes("Appointment_no_resource_overlap");
}

/** Verify that referenced records exist in THIS tenant and are usable. */
async function validateReferences(
  ctx: TenantContext,
  input: { patientId: string; providerId: string; resourceId: string | null; appointmentTypeId: string | null },
  opts: { allowInactive?: { providerId?: string; resourceId?: string | null; appointmentTypeId?: string | null } } = {},
) {
  const db = tenantDb(ctx.tenantId);
  const [patient, provider, resource, type] = await Promise.all([
    db.patient.findUnique({ where: { id: input.patientId }, select: { id: true, archivedAt: true } }),
    db.provider.findUnique({ where: { id: input.providerId }, select: { id: true, active: true } }),
    input.resourceId ? db.resource.findUnique({ where: { id: input.resourceId }, select: { id: true, active: true, locationId: true } }) : null,
    input.appointmentTypeId
      ? db.appointmentType.findUnique({ where: { id: input.appointmentTypeId }, select: { id: true, active: true } })
      : null,
  ]);
  const errors: Record<string, string> = {};
  if (!patient) errors.patientId = "Pacijent nije pronađen.";
  else if (patient.archivedAt) errors.patientId = "Pacijent je arhiviran.";
  if (!provider) errors.providerId = "Doktor nije pronađen.";
  else if (!provider.active && opts.allowInactive?.providerId !== provider.id) errors.providerId = "Doktor nije aktivan.";
  if (input.resourceId && !resource) errors.resourceId = "Stolica/prostorija nije pronađena.";
  else if (resource && !resource.active && opts.allowInactive?.resourceId !== resource.id) errors.resourceId = "Stolica/prostorija nije aktivna.";
  if (input.appointmentTypeId && !type) errors.appointmentTypeId = "Vrsta termina nije pronađena.";
  else if (type && !type.active && opts.allowInactive?.appointmentTypeId !== type.id) errors.appointmentTypeId = "Vrsta termina nije aktivna.";
  if (Object.keys(errors).length) throw validationError(errors);
  return { resourceLocationId: resource?.locationId ?? null };
}

export interface SaveResult {
  appointment: Appointment;
  outsideWorkingHours: boolean;
}

export async function createAppointment(ctx: TenantContext, raw: unknown): Promise<SaveResult> {
  assertPermission(ctx, "appointments.write");
  const input = parseInput(appointmentInputSchema, raw);
  const { resourceLocationId } = await validateReferences(ctx, input);
  const locationId = await pickLocation(ctx, input.locationId, resourceLocationId);
  const [settings, location] = await Promise.all([getSettings(ctx), getLocation(ctx, locationId)]);
  const tz = settings.timezone;
  const start = zonedToUtc(input.date, input.startTime, tz);
  const end = new Date(start.getTime() + input.durationMin * 60_000);
  const allowOverlap = settings.allowDoubleBooking && input.allowOverlap;
  const db = tenantDb(ctx.tenantId);

  try {
    const appointment = await db.$transaction(async (tx) => {
      await lockScheduleKeys(tx, ctx.tenantId, [`provider:${input.providerId}`, ...(input.resourceId ? [`resource:${input.resourceId}`] : [])]);
      const conflicts = await loadConflicts(tx, { providerId: input.providerId, resourceId: input.resourceId, start, end });
      if (conflicts.length && !allowOverlap) throw conflictError(conflicts, settings.allowDoubleBooking);

      const created = await tx.appointment.create({
        data: {
          tenantId: ctx.tenantId,
          patientId: input.patientId,
          providerId: input.providerId,
          resourceId: input.resourceId,
          locationId,
          appointmentTypeId: input.appointmentTypeId,
          startsAt: start,
          endsAt: end,
          notes: input.notes,
          allowOverlap: conflicts.length > 0 && allowOverlap,
          createdById: ctx.userId,
          updatedById: ctx.userId,
        },
      });
      await audit(ctx, {
        action: "appointment.created",
        entityType: "Appointment",
        entityId: created.id,
        metadata: { patientId: input.patientId, overlapConfirmed: conflicts.length > 0 },
      }, tx);
      await queueCalendarSync(tx, { tenantId: ctx.tenantId, appointmentId: created.id, providerBefore: null, providerAfter: created.providerId });
      return created;
    });
    await trackFirst("first_appointment_created", ctx.tenantId, ctx.userId);
    return { appointment, outsideWorkingHours: !isWithinWorkingHours({ start, end }, input.date, location.workingHours, tz) };
  } catch (e) {
    if (isExclusionViolation(e)) throw conflict("Termin se preklapa sa drugim terminom.", { conflicts: [], canOverride: settings.allowDoubleBooking });
    throw e;
  }
}

export async function updateAppointment(ctx: TenantContext, appointmentId: string, raw: unknown): Promise<SaveResult> {
  assertPermission(ctx, "appointments.write");
  const input = parseInput(appointmentInputSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const existing = await db.appointment.findUnique({ where: { id: appointmentId } });
  if (!existing) throw notFound("Termin nije pronađen.");
  if (!EDITABLE_STATUSES.includes(existing.status)) {
    throw new AppError("CONFLICT", "Termin u ovom statusu se ne može menjati.");
  }
  const { resourceLocationId } = await validateReferences(ctx, input, {
    allowInactive: { providerId: existing.providerId, resourceId: existing.resourceId, appointmentTypeId: existing.appointmentTypeId },
  });
  // Without a chair and without an explicit choice, an edited appointment stays where it was.
  const locationId = await pickLocation(ctx, input.locationId ?? (resourceLocationId ? null : existing.locationId), resourceLocationId, existing.locationId);
  const [settings, location] = await Promise.all([getSettings(ctx), getLocation(ctx, locationId)]);
  const tz = settings.timezone;
  const start = zonedToUtc(input.date, input.startTime, tz);
  const end = new Date(start.getTime() + input.durationMin * 60_000);
  const allowOverlap = settings.allowDoubleBooking && input.allowOverlap;

  const next = {
    patientId: input.patientId,
    providerId: input.providerId,
    resourceId: input.resourceId,
    locationId,
    appointmentTypeId: input.appointmentTypeId,
    startsAt: start,
    endsAt: end,
    notes: input.notes,
  };
  const changed = changedFields(existing, next);

  try {
    const appointment = await db.$transaction(async (tx) => {
      await lockScheduleKeys(tx, ctx.tenantId, [`provider:${input.providerId}`, ...(input.resourceId ? [`resource:${input.resourceId}`] : [])]);
      const conflicts = await loadConflicts(tx, { id: appointmentId, providerId: input.providerId, resourceId: input.resourceId, start, end });
      if (conflicts.length && !allowOverlap) throw conflictError(conflicts, settings.allowDoubleBooking);
      const updated = await tx.appointment.update({
        where: { id: appointmentId },
        data: { ...next, allowOverlap: conflicts.length > 0 && allowOverlap, updatedById: ctx.userId },
      });
      if (changed.length) {
        await audit(ctx, { action: "appointment.updated", entityType: "Appointment", entityId: appointmentId, metadata: { fields: changed } }, tx);
      }
      await queueCalendarSync(tx, { tenantId: ctx.tenantId, appointmentId, providerBefore: existing.providerId, providerAfter: updated.providerId });
      return updated;
    });
    return { appointment, outsideWorkingHours: !isWithinWorkingHours({ start, end }, input.date, location.workingHours, tz) };
  } catch (e) {
    if (isExclusionViolation(e)) throw conflict("Termin se preklapa sa drugim terminom.", { conflicts: [], canOverride: settings.allowDoubleBooking });
    throw e;
  }
}

/** Statuses that can only be set once the appointment's day has arrived. */
const REQUIRES_STARTED_DAY: AppointmentStatusValue[] = ["arrived", "in_progress", "completed", "no_show"];

export async function changeAppointmentStatus(ctx: TenantContext, appointmentId: string, raw: unknown, now = new Date()) {
  assertPermission(ctx, "appointments.write");
  const { status, reason, allowOverlap: overrideRequested } = parseInput(appointmentStatusChangeSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const existing = await db.appointment.findUnique({ where: { id: appointmentId } });
  if (!existing) throw notFound("Termin nije pronađen.");
  if (existing.status === status) return existing;
  if (!canTransition(existing.status, status)) {
    throw new AppError("CONFLICT", "Ova promena statusa nije dozvoljena.");
  }
  const settings = await getSettings(ctx);
  if (REQUIRES_STARTED_DAY.includes(status) && utcToZoned(existing.startsAt, settings.timezone).date > todayIn(settings.timezone, now)) {
    throw new AppError("CONFLICT", "Termin je u budućnosti — ovaj status još nije moguć.");
  }

  try {
    return await db.$transaction(async (tx) => {
      let allowOverlap = existing.allowOverlap;
      if (NON_BLOCKING.includes(existing.status) && !NON_BLOCKING.includes(status)) {
        // Re-activating a cancelled / no-show appointment: the slot may have been taken meanwhile.
        await lockScheduleKeys(tx, ctx.tenantId, [`provider:${existing.providerId}`, ...(existing.resourceId ? [`resource:${existing.resourceId}`] : [])]);
        const conflicts = await loadConflicts(tx, {
          id: existing.id, providerId: existing.providerId, resourceId: existing.resourceId, start: existing.startsAt, end: existing.endsAt,
        });
        const override = settings.allowDoubleBooking && overrideRequested;
        if (conflicts.length && !override) throw conflictError(conflicts, settings.allowDoubleBooking);
        allowOverlap = conflicts.length > 0 && override;
      }
      const updated = await tx.appointment.update({
        where: { id: appointmentId },
        data: {
          status,
          allowOverlap,
          statusChangedAt: now,
          cancelReason: status === "cancelled" ? reason : existing.status === "cancelled" ? null : existing.cancelReason,
          updatedById: ctx.userId,
        },
      });
      await audit(ctx, {
        action: "appointment.status_changed",
        entityType: "Appointment",
        entityId: appointmentId,
        metadata: { from: existing.status, to: status },
      }, tx);
      await queueCalendarSync(tx, { tenantId: ctx.tenantId, appointmentId, providerBefore: null, providerAfter: updated.providerId });
      return updated;
    });
  } catch (e) {
    if (isExclusionViolation(e)) throw conflict("Termin se preklapa sa drugim terminom.", { conflicts: [], canOverride: settings.allowDoubleBooking });
    throw e;
  }
}

export async function getAppointment(ctx: TenantContext, appointmentId: string): Promise<AppointmentWithRelations> {
  assertPermission(ctx, "appointments.read");
  const a = await tenantDb(ctx.tenantId).appointment.findUnique({ where: { id: appointmentId }, include: APPOINTMENT_INCLUDE });
  if (!a) throw notFound("Termin nije pronađen.");
  return a;
}

const rangeSchema = z.object({
  from: isoDateSchema,
  to: isoDateSchema,
  providerId: z.uuid().optional(),
  locationId: z.uuid().optional(),
  includeCancelled: z.boolean().optional().default(true),
});

/** Appointments whose start falls in local dates [from, to] (inclusive). */
export async function listAppointments(ctx: TenantContext, raw: z.input<typeof rangeSchema>) {
  assertPermission(ctx, "appointments.read");
  const q = parseInput(rangeSchema, raw);
  if (q.to < q.from || addDays(q.from, 62) < q.to) throw validationError({ to: "Neispravan opseg datuma." });
  const tz = ctx.timezone;
  return tenantDb(ctx.tenantId).appointment.findMany({
    where: {
      startsAt: { gte: dayRangeUtc(q.from, tz).start, lt: dayRangeUtc(q.to, tz).end },
      providerId: q.providerId,
      locationId: q.locationId,
      status: q.includeCancelled ? undefined : { notIn: NON_BLOCKING },
    },
    include: APPOINTMENT_INCLUDE,
    orderBy: [{ startsAt: "asc" }],
  });
}

const slotsSchema = z.object({
  date: isoDateSchema,
  providerId: z.uuid(),
  resourceId: z.uuid().nullable().optional(),
  locationId: z.uuid().nullable().optional(),
  durationMin: z.coerce.number().int().min(5).max(720),
  excludeAppointmentId: z.uuid().optional(),
});

export async function findAvailableSlots(ctx: TenantContext, raw: z.input<typeof slotsSchema>, now = new Date()) {
  assertPermission(ctx, "appointments.read");
  const q = parseInput(slotsSchema, raw);
  const resource = q.resourceId ? await tenantDb(ctx.tenantId).resource.findUnique({ where: { id: q.resourceId }, select: { locationId: true } }) : null;
  const locationId = resource?.locationId ?? (await resolveLocationId(ctx, q.locationId));
  const [settings, location] = await Promise.all([getSettings(ctx), getLocation(ctx, locationId)]);
  const { start, end } = dayRangeUtc(q.date, settings.timezone);
  const busy = await tenantDb(ctx.tenantId).appointment.findMany({
    where: {
      id: q.excludeAppointmentId ? { not: q.excludeAppointmentId } : undefined,
      status: { notIn: NON_BLOCKING },
      startsAt: { lt: end },
      endsAt: { gt: start },
      OR: [{ providerId: q.providerId }, ...(q.resourceId ? [{ resourceId: q.resourceId }] : [])],
    },
    select: { startsAt: true, endsAt: true },
  });
  return availableSlots({
    date: q.date,
    tz: settings.timezone,
    workingHours: location.workingHours,
    slotIntervalMin: settings.slotIntervalMin,
    durationMin: q.durationMin,
    busy: busy.map((b) => ({ start: b.startsAt, end: b.endsAt })),
    notBefore: now,
  });
}

/** Options for the appointment form (active only, plus any currently-selected inactive ones). */
export async function getSchedulingOptions(ctx: TenantContext, locationId: string = ctx.locationId) {
  assertPermission(ctx, "appointments.read");
  const db = tenantDb(ctx.tenantId);
  const [providers, resources, types, settings, locations, location] = await Promise.all([
    db.provider.findMany({ orderBy: { displayName: "asc" } }),
    db.resource.findMany({ orderBy: { name: "asc" } }),
    db.appointmentType.findMany({ orderBy: { name: "asc" } }),
    getSettings(ctx),
    db.location.findMany({ orderBy: [{ isPrimary: "desc" }, { name: "asc" }], select: { id: true, name: true, active: true, isPrimary: true } }),
    getLocation(ctx, locationId),
  ]);
  return { providers, resources, types, settings, locations, location };
}
