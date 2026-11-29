import type { ClinicalNoteVersion, Prisma } from "@prisma/client";
import { tenantDb, type TenantTx } from "../../db/tenant-db";
import { assertPermission, type TenantContext } from "../../auth/context";
import { audit } from "../../audit";
import { AppError, conflict, notFound, validationError } from "../../errors";
import { parseInput } from "../../validate";
import { amendmentSchema, noteContentSchema, treatmentSchema, voidSchema, type NoteContent } from "@/lib/validation";
import { todayIn, utcToZoned } from "@/lib/dates";
import { requirePatient } from "./common";
import { assertExtractionForVisit } from "./dictation";
import { z } from "zod";
import { resolveLocationId } from "../locations";
import { trackFirst } from "../../analytics";

// ── Visits ───────────────────────────────────────────────────────────────────

const VISIT_INCLUDE = {
  patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true } },
  provider: { select: { id: true, displayName: true } },
  appointment: { select: { id: true, startsAt: true, status: true } },
  notes: { include: { versions: { orderBy: { version: "asc" } } }, orderBy: { createdAt: "asc" } },
  treatments: {
    orderBy: { performedAt: "asc" },
    include: { procedure: { select: { name: true } }, planItem: { select: { id: true, description: true, status: true } } },
  },
  odontogram: { orderBy: { recordedAt: "asc" } },
} satisfies Prisma.VisitInclude;

export type VisitDetail = Prisma.VisitGetPayload<{ include: typeof VISIT_INCLUDE }>;

export async function listVisits(ctx: TenantContext, patientId: string) {
  assertPermission(ctx, "clinical.read");
  const db = tenantDb(ctx.tenantId);
  await requirePatient(db, patientId);
  return db.visit.findMany({
    where: { patientId },
    orderBy: { startedAt: "desc" },
    include: {
      provider: { select: { displayName: true } },
      notes: { select: { status: true } },
      treatments: { where: { voidedAt: null }, select: { description: true, toothNumber: true } },
    },
  });
}

export async function getVisit(ctx: TenantContext, visitId: string): Promise<VisitDetail> {
  assertPermission(ctx, "clinical.read");
  const v = await tenantDb(ctx.tenantId).visit.findUnique({ where: { id: visitId }, include: VISIT_INCLUDE });
  if (!v) throw notFound("Poseta nije pronađena.");
  return v;
}

const startVisitSchema = z.object({
  appointmentId: z.uuid().optional().nullable(),
  providerId: z.uuid().optional().nullable(),
  locationId: z.uuid().optional().nullable(),
});

/**
 * Start a visit for a patient, optionally from an appointment (idempotent per appointment).
 * Starting a visit from today's appointment moves the appointment to "in progress".
 */
export async function startVisit(ctx: TenantContext, patientId: string, raw: unknown = {}, now = new Date()) {
  assertPermission(ctx, "clinical.write");
  const input = parseInput(startVisitSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const patient = await requirePatient(db, patientId);
  if (patient.archivedAt) throw conflict("Pacijent je arhiviran.");

  let providerId = input.providerId ?? null;
  let appointment: { id: string; providerId: string; locationId: string; status: string; startsAt: Date; patientId: string } | null = null;
  if (input.appointmentId) {
    appointment = await db.appointment.findUnique({ where: { id: input.appointmentId } });
    if (!appointment || appointment.patientId !== patientId) throw validationError({ appointmentId: "Termin ne pripada pacijentu." });
    const existing = await db.visit.findUnique({ where: { tenantId_appointmentId: { tenantId: ctx.tenantId, appointmentId: appointment.id } } });
    if (existing) return existing;
    if (["cancelled", "no_show"].includes(appointment.status)) throw conflict("Termin je otkazan ili pacijent nije došao.");
    providerId = providerId ?? appointment.providerId;
  }
  if (!providerId) {
    const own = await db.provider.findFirst({ where: { membershipId: ctx.membershipId, active: true } });
    providerId = own?.id ?? null;
  }
  if (!providerId) throw validationError({ providerId: "Izaberite doktora za posetu." });
  const provider = await db.provider.findUnique({ where: { id: providerId } });
  if (!provider) throw validationError({ providerId: "Doktor nije pronađen." });

  // A visit from an appointment happens where the appointment is; otherwise at the user's current location.
  const locationId = appointment ? appointment.locationId : await resolveLocationId(ctx, input.locationId);

  const visit = await db.$transaction(async (tx) => {
    const visit = await tx.visit.create({
      data: { tenantId: ctx.tenantId, patientId, providerId: provider.id, appointmentId: appointment?.id ?? null, locationId, createdById: ctx.userId, startedAt: now },
    });
    if (
      appointment &&
      ["scheduled", "confirmed", "arrived"].includes(appointment.status) &&
      utcToZoned(appointment.startsAt, ctx.timezone).date === todayIn(ctx.timezone, now)
    ) {
      await tx.appointment.update({ where: { id: appointment.id }, data: { status: "in_progress", statusChangedAt: now, updatedById: ctx.userId } });
      await audit(ctx, { action: "appointment.status_changed", entityType: "Appointment", entityId: appointment.id, metadata: { from: appointment.status, to: "in_progress", via: "visit" } }, tx);
    }
    await audit(ctx, { action: "visit.started", entityType: "Visit", entityId: visit.id, metadata: { patientId, appointmentId: appointment?.id ?? null } }, tx);
    return visit;
  });
  await trackFirst("first_visit_recorded", ctx.tenantId, ctx.userId);
  return visit;
}

/** Close a visit. Requires all notes to be signed. Completes the linked appointment if in progress. */
export async function closeVisit(ctx: TenantContext, visitId: string, now = new Date()) {
  assertPermission(ctx, "clinical.write");
  const db = tenantDb(ctx.tenantId);
  const visit = await db.visit.findUnique({ where: { id: visitId }, include: { notes: true, appointment: true } });
  if (!visit) throw notFound("Poseta nije pronađena.");
  if (visit.status === "closed") return visit;
  if (visit.notes.some((n) => n.status === "draft")) throw conflict("Poseta ima nepotpisane beleške. Potpišite ih pre zatvaranja posete.");
  return db.$transaction(async (tx) => {
    const closed = await tx.visit.update({ where: { id: visitId }, data: { status: "closed", closedAt: now } });
    if (visit.appointment && ["arrived", "in_progress"].includes(visit.appointment.status)) {
      await tx.appointment.update({ where: { id: visit.appointment.id }, data: { status: "completed", statusChangedAt: now, updatedById: ctx.userId } });
      await audit(ctx, { action: "appointment.status_changed", entityType: "Appointment", entityId: visit.appointment.id, metadata: { from: visit.appointment.status, to: "completed", via: "visit" } }, tx);
    }
    await audit(ctx, { action: "visit.closed", entityType: "Visit", entityId: visitId }, tx);
    return closed;
  });
}

async function requireOpenVisit(tx: TenantTx, visitId: string) {
  const visit = await tx.visit.findUnique({ where: { id: visitId } });
  if (!visit) throw notFound("Poseta nije pronađena.");
  if (visit.status !== "open") throw conflict("Poseta je zatvorena. Za ispravke koristite dopunu beleške.");
  return visit;
}

// ── Clinical notes ───────────────────────────────────────────────────────────

const CONTENT_FIELDS = ["chiefComplaint", "findings", "diagnosisCode", "diagnosisText", "treatmentText", "recommendations", "followUpDate"] as const;

function toVersionData(c: NoteContent) {
  return { ...c, followUpDate: c.followUpDate ? new Date(`${c.followUpDate}T00:00:00Z`) : null };
}

function hasContent(c: Partial<Record<(typeof CONTENT_FIELDS)[number], unknown>>) {
  return CONTENT_FIELDS.some((f) => c[f] != null && c[f] !== "");
}

/** The version that represents the note today (latest amendment, else original/draft). */
export function currentVersion(versions: ClinicalNoteVersion[]): ClinicalNoteVersion | undefined {
  return [...versions].sort((a, b) => b.version - a.version)[0];
}

/** Create or update the DRAFT note of a visit. Signed notes cannot be edited (use amendNote). */
const aiRefSchema = z.object({ aiExtractionId: z.uuid().optional().nullable().or(z.literal("")) });

export async function saveNoteDraft(ctx: TenantContext, visitId: string, noteId: string | null, raw: unknown) {
  assertPermission(ctx, "clinical.write");
  const content = parseInput(noteContentSchema, raw);
  const aiExtractionId = parseInput(aiRefSchema, raw).aiExtractionId || null;
  if (aiExtractionId) await assertExtractionForVisit(ctx, aiExtractionId, visitId);
  const ai = aiExtractionId ? { aiAssisted: true, aiExtractionId } : {};
  const db = tenantDb(ctx.tenantId);
  return db.$transaction(async (tx) => {
    const visit = await requireOpenVisit(tx, visitId);
    if (!noteId) {
      const note = await tx.clinicalNote.create({ data: { tenantId: ctx.tenantId, patientId: visit.patientId, visitId, createdById: ctx.userId } });
      await tx.clinicalNoteVersion.create({ data: { ...toVersionData(content), ...ai, tenantId: ctx.tenantId, noteId: note.id, version: 1, kind: "draft", authorId: ctx.userId } });
      await audit(ctx, { action: "note.draft_saved", entityType: "ClinicalNote", entityId: note.id, metadata: { visitId } }, tx);
      return note;
    }
    const note = await tx.clinicalNote.findUnique({ where: { id: noteId }, include: { versions: true } });
    if (!note || note.visitId !== visitId) throw notFound("Beleška nije pronađena.");
    if (note.status !== "draft") throw conflict("Beleška je potpisana. Izmene se unose kao dopuna sa razlogom.");
    const draft = note.versions.find((v) => v.kind === "draft");
    if (!draft) throw new Error("Draft version missing");
    // AI assistance is sticky: once a draft contained AI content, later manual edits keep the flag.
    await tx.clinicalNoteVersion.update({ where: { id: draft.id }, data: { ...toVersionData(content), ...ai, authorId: ctx.userId } });
    await audit(ctx, { action: "note.draft_saved", entityType: "ClinicalNote", entityId: note.id, metadata: { visitId } }, tx);
    return note;
  });
}

/** Sign (approve) a draft. The signed content becomes immutable (enforced by a DB trigger). */
export async function signNote(ctx: TenantContext, noteId: string, now = new Date()) {
  assertPermission(ctx, "clinical.sign");
  const db = tenantDb(ctx.tenantId);
  return db.$transaction(async (tx) => {
    const note = await tx.clinicalNote.findUnique({ where: { id: noteId }, include: { versions: true } });
    if (!note) throw notFound("Beleška nije pronađena.");
    if (note.status === "signed") throw conflict("Beleška je već potpisana.");
    const draft = note.versions.find((v) => v.kind === "draft");
    if (!draft || !hasContent(draft)) throw new AppError("VALIDATION", "Beleška je prazna.");
    await tx.clinicalNoteVersion.update({ where: { id: draft.id }, data: { kind: "original" } });
    const signed = await tx.clinicalNote.update({ where: { id: noteId }, data: { status: "signed", signedAt: now, signedById: ctx.userId } });
    await audit(ctx, { action: "note.signed", entityType: "ClinicalNote", entityId: noteId, metadata: { visitId: note.visitId } }, tx);
    return signed;
  });
}

/** Correct a signed note: appends a new immutable version with a mandatory reason. */
export async function amendNote(ctx: TenantContext, noteId: string, raw: unknown) {
  assertPermission(ctx, "clinical.sign");
  const { amendmentReason, ...content } = parseInput(amendmentSchema, raw);
  if (!hasContent(content)) throw new AppError("VALIDATION", "Dopuna je prazna.");
  const db = tenantDb(ctx.tenantId);
  return db.$transaction(async (tx) => {
    const note = await tx.clinicalNote.findUnique({ where: { id: noteId }, include: { versions: true } });
    if (!note) throw notFound("Beleška nije pronađena.");
    if (note.status !== "signed") throw conflict("Nepotpisana beleška se menja direktno, bez dopune.");
    const version = Math.max(...note.versions.map((v) => v.version)) + 1;
    const v = await tx.clinicalNoteVersion.create({
      data: { ...toVersionData(content), amendmentReason, tenantId: ctx.tenantId, noteId, version, kind: "amendment", authorId: ctx.userId },
    });
    await audit(ctx, { action: "note.amended", entityType: "ClinicalNote", entityId: noteId, metadata: { version } }, tx);
    return v;
  });
}

// ── Performed treatments ─────────────────────────────────────────────────────

export async function recordTreatment(ctx: TenantContext, visitId: string, raw: unknown, now = new Date()) {
  assertPermission(ctx, "clinical.write");
  const input = parseInput(treatmentSchema, raw);
  const db = tenantDb(ctx.tenantId);
  return db.$transaction(async (tx) => {
    const visit = await requireOpenVisit(tx, visitId);
    if (input.procedureId && !(await tx.procedure.findUnique({ where: { id: input.procedureId } }))) {
      throw validationError({ procedureId: "Procedura nije pronađena." });
    }
    let planItem = null;
    if (input.planItemId) {
      planItem = await tx.treatmentPlanItem.findUnique({ where: { id: input.planItemId }, include: { plan: true } });
      if (!planItem || planItem.plan.patientId !== visit.patientId) throw validationError({ planItemId: "Stavka plana ne pripada pacijentu." });
      if (["completed", "cancelled"].includes(planItem.status)) throw conflict("Stavka plana je već završena ili otkazana.");
    }
    const treatment = await tx.treatment.create({
      data: {
        tenantId: ctx.tenantId,
        patientId: visit.patientId,
        visitId,
        planItemId: planItem?.id ?? null,
        procedureId: input.procedureId,
        providerId: visit.providerId,
        toothNumber: input.toothNumber,
        surfaces: input.toothNumber ? input.surfaces : [],
        description: input.description,
        price: input.price,
        notes: input.notes,
        performedAt: now,
        createdById: ctx.userId,
      },
    });
    if (planItem) {
      const status = input.completePlanItem ? "completed" : "in_progress";
      await tx.treatmentPlanItem.update({
        where: { id: planItem.id },
        data: { status, completedAt: input.completePlanItem ? now : null },
      });
      await audit(ctx, { action: "plan.item_status_changed", entityType: "TreatmentPlan", entityId: planItem.planId, metadata: { itemId: planItem.id, from: planItem.status, to: status, via: "treatment" } }, tx);
    }
    await audit(ctx, { action: "treatment.recorded", entityType: "Visit", entityId: visitId, metadata: { treatmentId: treatment.id, tooth: input.toothNumber } }, tx);
    return treatment;
  });
}

/** Void a recorded treatment (charge). If it completed a plan item, the item reopens. */
export async function voidTreatment(ctx: TenantContext, treatmentId: string, raw: unknown, now = new Date()) {
  assertPermission(ctx, "clinical.write");
  const { reason } = parseInput(voidSchema, raw);
  const db = tenantDb(ctx.tenantId);
  return db.$transaction(async (tx) => {
    const t = await tx.treatment.findUnique({ where: { id: treatmentId } });
    if (!t) throw notFound("Usluga nije pronađena.");
    if (t.voidedAt) throw conflict("Usluga je već stornirana.");
    await tx.treatment.update({ where: { id: treatmentId }, data: { voidedAt: now, voidReason: reason, voidedById: ctx.userId } });
    if (t.planItemId) {
      const remaining = await tx.treatment.count({ where: { planItemId: t.planItemId, voidedAt: null } });
      const item = await tx.treatmentPlanItem.findUnique({ where: { id: t.planItemId } });
      if (item && item.status === "completed") {
        await tx.treatmentPlanItem.update({ where: { id: item.id }, data: { status: remaining > 0 ? "in_progress" : "planned", completedAt: null } });
      }
    }
    await audit(ctx, { action: "treatment.voided", entityType: "Patient", entityId: t.patientId, metadata: { treatmentId } }, tx);
  });
}
