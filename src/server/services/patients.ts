import type { Prisma } from "@prisma/client";
import { tenantDb, type TenantTx } from "../db/tenant-db";
import { assertPermission, can, type TenantContext } from "../auth/context";
import { audit, changedFields } from "../audit";
import { conflict, notFound, validationError } from "../errors";
import { parseInput } from "../validate";
import {
  consentSchema,
  medicalProfileSchema,
  patientCreateSchema,
  patientInputSchema,
  patientListQuerySchema,
  quickPatientSchema,
} from "@/lib/validation";
import { buildSearchName, foldForSearch, phoneToDigits } from "@/lib/text";
import { jmbgBirthDate } from "@/lib/jmbg";
import { assertWithinLimit } from "./usage";
import { trackFirst } from "../analytics";

const ACTIVE_STATUSES = ["scheduled", "confirmed", "arrived", "in_progress"] as const;

/** Fields safe for lists: no medical data, no national ID. */
const LIST_SELECT = {
  id: true,
  patientNumber: true,
  firstName: true,
  lastName: true,
  dateOfBirth: true,
  phone: true,
  email: true,
  city: true,
  archivedAt: true,
} satisfies Prisma.PatientSelect;

export type PatientListItem = Prisma.PatientGetPayload<{ select: typeof LIST_SELECT }> & {
  nextAppointmentAt: Date | null;
};

function buildSearchWhere(q: string): Prisma.PatientWhereInput | undefined {
  const query = q.trim();
  if (!query) return undefined;
  const digits = phoneToDigits(query) ?? "";
  const or: Prisma.PatientWhereInput[] = [];

  const tokens = foldForSearch(query).split(" ").filter(Boolean);
  if (tokens.length) or.push({ AND: tokens.map((t) => ({ searchName: { contains: t } })) });
  if (/^\d{1,9}$/.test(query)) or.push({ patientNumber: Number(query) });
  if (digits.length >= 4) or.push({ phoneDigits: { contains: digits } });
  if (/^\d{13}$/.test(query)) or.push({ nationalId: query });
  const email = query.toLowerCase();
  if (email.includes("@")) or.push({ email: { contains: email, mode: "insensitive" } });
  return { OR: or };
}

export async function listPatients(ctx: TenantContext, rawQuery: unknown = {}) {
  assertPermission(ctx, "patients.read");
  const { q, page, pageSize, archived } = parseInput(patientListQuerySchema, rawQuery);
  const db = tenantDb(ctx.tenantId);

  const where: Prisma.PatientWhereInput = {
    archivedAt: archived ? { not: null } : null,
    ...buildSearchWhere(q),
  };
  const [total, rows] = await Promise.all([
    db.patient.count({ where }),
    db.patient.findMany({
      where,
      select: {
        ...LIST_SELECT,
        appointments: can(ctx, "appointments.read")
          ? {
              where: { startsAt: { gte: new Date() }, status: { in: [...ACTIVE_STATUSES] } },
              orderBy: { startsAt: "asc" },
              take: 1,
              select: { startsAt: true },
            }
          : false,
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { patientNumber: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const items: PatientListItem[] = rows.map(({ appointments, ...p }) => ({
    ...p,
    nextAppointmentAt: (appointments as { startsAt: Date }[] | undefined)?.[0]?.startsAt ?? null,
  }));
  return { items, total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Lightweight search for pickers (appointment form). */
export async function searchPatients(ctx: TenantContext, q: string, limit = 10) {
  assertPermission(ctx, "patients.read");
  if (q.trim().length < 2) return [];
  return tenantDb(ctx.tenantId).patient.findMany({
    where: { archivedAt: null, ...buildSearchWhere(q.slice(0, 100)) },
    select: { id: true, patientNumber: true, firstName: true, lastName: true, dateOfBirth: true, phone: true },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: Math.min(limit, 25),
  });
}

/** Latest consent state per type. */
function latestConsents(rows: { type: string; granted: boolean; recordedAt: Date }[]) {
  const map = new Map<string, { granted: boolean; recordedAt: Date }>();
  for (const r of rows) {
    const prev = map.get(r.type);
    if (!prev || prev.recordedAt < r.recordedAt) map.set(r.type, { granted: r.granted, recordedAt: r.recordedAt });
  }
  return Object.fromEntries(map) as Record<string, { granted: boolean; recordedAt: Date }>;
}

export async function getPatient(ctx: TenantContext, patientId: string, opts: { audit?: boolean } = {}) {
  assertPermission(ctx, "patients.read");
  const db = tenantDb(ctx.tenantId);
  const patient = await db.patient.findUnique({ where: { id: patientId } });
  if (!patient) throw notFound("Pacijent nije pronađen.");

  const canMedical = can(ctx, "patients.medical.read");
  const [consents, medicalProfile] = await Promise.all([
    db.patientConsent.findMany({ where: { patientId }, orderBy: { recordedAt: "asc" } }),
    canMedical ? db.patientMedicalProfile.findUnique({ where: { tenantId_patientId: { tenantId: ctx.tenantId, patientId } } }) : null,
  ]);

  if (opts.audit !== false) {
    await audit(ctx, {
      action: canMedical ? "patient.medical_viewed" : "patient.viewed",
      entityType: "Patient",
      entityId: patientId,
    });
  }

  return {
    patient,
    consents: latestConsents(consents),
    consentHistory: consents,
    medicalProfile: canMedical ? (medicalProfile ?? { allergies: null, chronicConditions: null, medications: null, medicalNotes: null, updatedAt: null, updatedById: null }) : null,
  };
}

async function nextPatientNumber(tx: TenantTx, tenantId: string): Promise<number> {
  // Atomic increment (raw SQL is not tenant-scoped automatically: tenantId passed explicitly).
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO app."TenantCounter" ("tenantId", "key", "value") VALUES (${tenantId}::uuid, 'patient_number', 1)
    ON CONFLICT ("tenantId", "key") DO UPDATE SET "value" = "TenantCounter"."value" + 1
    RETURNING "value"`;
  return rows[0].value;
}

function checkDobMatchesJmbg(nationalId: string | null, dateOfBirth: string | null) {
  if (nationalId && dateOfBirth) {
    const fromJmbg = jmbgBirthDate(nationalId);
    if (fromJmbg && fromJmbg !== dateOfBirth) {
      throw validationError({ dateOfBirth: "Datum rođenja se ne poklapa sa JMBG-om." });
    }
  }
}

function isUniqueViolation(e: unknown, field: string): boolean {
  const err = e as { code?: string; meta?: { target?: string[] | string } };
  if (err?.code !== "P2002") return false;
  const target = err.meta?.target;
  return Array.isArray(target) ? target.includes(field) : String(target ?? "").includes(field);
}

export async function createPatient(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "patients.write");
  const input = parseInput(patientCreateSchema, raw);
  const { consentRemindersSms, consentRemindersEmail, ...data } = input;
  checkDobMatchesJmbg(data.nationalId, data.dateOfBirth);
  const db = tenantDb(ctx.tenantId);

  try {
    const created = await db.$transaction(async (tx) => {
      await assertWithinLimit(tx, ctx, "patients");
      const patientNumber = await nextPatientNumber(tx, ctx.tenantId);
      const patient = await tx.patient.create({
        data: {
          ...data,
          dateOfBirth: data.dateOfBirth ? new Date(`${data.dateOfBirth}T00:00:00Z`) : null,
          searchName: buildSearchName(data.firstName, data.lastName),
          phoneDigits: phoneToDigits(data.phone),
          patientNumber,
          tenantId: ctx.tenantId,
          createdById: ctx.userId,
          updatedById: ctx.userId,
        },
      });
      const consentRows = [
        { type: "reminders_sms" as const, granted: consentRemindersSms },
        { type: "reminders_email" as const, granted: consentRemindersEmail },
      ].filter((c) => c.granted);
      if (consentRows.length) {
        await tx.patientConsent.createMany({
          data: consentRows.map((c) => ({ ...c, tenantId: ctx.tenantId, patientId: patient.id, recordedById: ctx.userId })),
        });
      }
      await audit(ctx, { action: "patient.created", entityType: "Patient", entityId: patient.id }, tx);
      return patient;
    });
    await trackFirst("first_patient_created", ctx.tenantId, ctx.userId);
    return created;
  } catch (e) {
    if (isUniqueViolation(e, "nationalId")) throw validationError({ nationalId: "Pacijent sa ovim JMBG-om već postoji." });
    throw e;
  }
}

/** Same name, or the same phone number, as an existing (not archived) patient. */
export async function findPossibleDuplicates(ctx: TenantContext, input: { firstName: string; lastName: string; phone: string | null }) {
  assertPermission(ctx, "patients.read");
  const digits = phoneToDigits(input.phone);
  const or: Prisma.PatientWhereInput[] = [{ searchName: buildSearchName(input.firstName, input.lastName) }];
  if (digits && digits.length >= 6) or.push({ phoneDigits: digits });
  return tenantDb(ctx.tenantId).patient.findMany({
    where: { archivedAt: null, OR: or },
    select: { id: true, patientNumber: true, firstName: true, lastName: true, dateOfBirth: true, phone: true },
    orderBy: { patientNumber: "asc" },
    take: 5,
  });
}

export type QuickAddResult =
  | { outcome: "created"; patient: { id: string; patientNumber: number; firstName: string; lastName: string; phone: string | null } }
  | { outcome: "possible_duplicates"; candidates: Awaited<ReturnType<typeof findPossibleDuplicates>> };

/**
 * Adds a patient with just a name and phone while booking an appointment. Possible duplicates are returned first
 * so the front desk can pick the existing patient; adding anyway is an explicit choice (`ignoreDuplicates`).
 * Same permission, plan limit and audit entry as the full patient form.
 */
export async function quickAddPatient(ctx: TenantContext, raw: unknown): Promise<QuickAddResult> {
  assertPermission(ctx, "patients.write");
  const { ignoreDuplicates, ...input } = parseInput(quickPatientSchema, raw);
  if (!ignoreDuplicates) {
    const candidates = await findPossibleDuplicates(ctx, input);
    if (candidates.length) return { outcome: "possible_duplicates", candidates };
  }
  const patient = await createPatient(ctx, input);
  return { outcome: "created", patient: { id: patient.id, patientNumber: patient.patientNumber, firstName: patient.firstName, lastName: patient.lastName, phone: patient.phone } };
}

export async function updatePatient(ctx: TenantContext, patientId: string, raw: unknown) {
  assertPermission(ctx, "patients.write");
  const data = parseInput(patientInputSchema, raw);
  checkDobMatchesJmbg(data.nationalId, data.dateOfBirth);
  const db = tenantDb(ctx.tenantId);

  const existing = await db.patient.findUnique({ where: { id: patientId } });
  if (!existing) throw notFound("Pacijent nije pronađen.");

  const next = {
    ...data,
    dateOfBirth: data.dateOfBirth ? new Date(`${data.dateOfBirth}T00:00:00Z`) : null,
    searchName: buildSearchName(data.firstName, data.lastName),
    phoneDigits: phoneToDigits(data.phone),
  };
  const changed = changedFields(existing, next).filter((f) => f !== "searchName" && f !== "phoneDigits");
  try {
    return await db.$transaction(async (tx) => {
      const patient = await tx.patient.update({ where: { id: patientId }, data: { ...next, updatedById: ctx.userId } });
      if (changed.length) {
        await audit(ctx, { action: "patient.updated", entityType: "Patient", entityId: patientId, metadata: { fields: changed } }, tx);
      }
      return patient;
    });
  } catch (e) {
    if (isUniqueViolation(e, "nationalId")) throw validationError({ nationalId: "Pacijent sa ovim JMBG-om već postoji." });
    throw e;
  }
}

/**
 * Archive (hide from active lists). Patients are never hard-deleted from the app:
 * medical documentation is subject to legal retention periods.
 */
export async function setPatientArchived(ctx: TenantContext, patientId: string, archived: boolean) {
  assertPermission(ctx, "patients.write");
  const db = tenantDb(ctx.tenantId);
  const existing = await db.patient.findUnique({ where: { id: patientId }, select: { id: true, archivedAt: true } });
  if (!existing) throw notFound("Pacijent nije pronađen.");
  if (archived) {
    const upcoming = await db.appointment.count({
      where: { patientId, startsAt: { gte: new Date() }, status: { in: [...ACTIVE_STATUSES] } },
    });
    if (upcoming > 0) throw conflict("Pacijent ima zakazane termine. Otkažite ih pre arhiviranja.");
  }
  await db.$transaction(async (tx) => {
    // Restoring an archived patient counts against the plan's active-patient limit again.
    if (!archived && existing.archivedAt) await assertWithinLimit(tx, ctx, "patients");
    await tx.patient.update({
      where: { id: patientId },
      data: { archivedAt: archived ? new Date() : null, updatedById: ctx.userId },
    });
    await audit(ctx, { action: archived ? "patient.archived" : "patient.restored", entityType: "Patient", entityId: patientId }, tx);
  });
}

export async function updateMedicalProfile(ctx: TenantContext, patientId: string, raw: unknown) {
  assertPermission(ctx, "patients.medical.write");
  const data = parseInput(medicalProfileSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const patient = await db.patient.findUnique({ where: { id: patientId }, select: { id: true } });
  if (!patient) throw notFound("Pacijent nije pronađen.");

  const key = { tenantId_patientId: { tenantId: ctx.tenantId, patientId } };
  const existing = await db.patientMedicalProfile.findUnique({ where: key });
  const changed = existing ? changedFields(existing, data) : Object.keys(data).filter((k) => data[k as keyof typeof data]);

  await db.$transaction(async (tx) => {
    await tx.patientMedicalProfile.upsert({
      where: key,
      create: { ...data, tenantId: ctx.tenantId, patientId, updatedById: ctx.userId },
      update: { ...data, updatedById: ctx.userId },
    });
    if (changed.length) {
      await audit(ctx, { action: "patient.medical_updated", entityType: "Patient", entityId: patientId, metadata: { fields: changed } }, tx);
    }
  });
}

export async function recordConsent(ctx: TenantContext, patientId: string, raw: unknown) {
  assertPermission(ctx, "patients.write");
  const input = parseInput(consentSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const patient = await db.patient.findUnique({ where: { id: patientId }, select: { id: true } });
  if (!patient) throw notFound("Pacijent nije pronađen.");
  await db.$transaction(async (tx) => {
    await tx.patientConsent.create({
      data: { tenantId: ctx.tenantId, patientId, type: input.type, granted: input.granted, note: input.note, recordedById: ctx.userId },
    });
    await audit(ctx, {
      action: "patient.consent_recorded",
      entityType: "Patient",
      entityId: patientId,
      metadata: { type: input.type, granted: input.granted },
    }, tx);
  });
}

export async function getPatientAppointments(ctx: TenantContext, patientId: string) {
  assertPermission(ctx, "patients.read", "appointments.read");
  return tenantDb(ctx.tenantId).appointment.findMany({
    where: { patientId },
    orderBy: { startsAt: "desc" },
    take: 100,
    include: {
      provider: { select: { displayName: true, color: true } },
      appointmentType: { select: { name: true, color: true } },
      resource: { select: { name: true } },
    },
  });
}
