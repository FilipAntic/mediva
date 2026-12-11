import type { FollowUpStatus, Prisma } from "@prisma/client";
import { tenantDb } from "../../db/tenant-db";
import { assertPermission, can, type TenantContext } from "../../auth/context";
import { audit } from "../../audit";
import { conflict, notFound, validationError } from "../../errors";
import { parseInput } from "../../validate";
import { closeTaskSchema, contactSchema, followUpSettingsSchema, manualTaskSchema } from "@/lib/validation";
import { todayIn } from "@/lib/dates";
import { z } from "zod";
import { cache } from "react";

export const OPEN: FollowUpStatus[] = ["pending", "assigned", "contacted"];

/** Balance tasks expose financial data → only for staff who may see finances. */
function visibilityFilter(ctx: TenantContext): Prisma.FollowUpTaskWhereInput {
  return can(ctx, "finance.read") ? {} : { kind: { not: "unpaid_balance" } };
}

const listQuery = z.object({
  view: z.enum(["open", "mine", "unassigned", "overdue", "closed"]).default("open"),
  kind: z.string().optional(),
});

export async function listTasks(ctx: TenantContext, raw: unknown = {}) {
  assertPermission(ctx, "followup.read");
  const q = parseInput(listQuery, raw);
  const today = new Date(`${todayIn(ctx.timezone)}T00:00:00Z`);
  const where: Prisma.FollowUpTaskWhereInput = {
    ...visibilityFilter(ctx),
    ...(q.view === "closed" ? { status: { notIn: OPEN } } : { status: { in: OPEN } }),
    ...(q.view === "mine" ? { assignedToMembershipId: ctx.membershipId } : {}),
    ...(q.view === "unassigned" ? { assignedToMembershipId: null } : {}),
    ...(q.view === "overdue" ? { dueDate: { lt: today } } : {}),
    ...(q.kind ? { kind: q.kind as never } : {}),
  };
  return tenantDb(ctx.tenantId).followUpTask.findMany({
    where,
    include: {
      patient: { select: { id: true, firstName: true, lastName: true, phone: true, patientNumber: true } },
      assignedTo: { select: { id: true, user: { select: { fullName: true } } } },
      contacts: { orderBy: { contactedAt: "desc" }, take: 1 },
    },
    orderBy: q.view === "closed" ? [{ resolvedAt: "desc" }] : [{ priority: "asc" }, { dueDate: "asc" }],
    take: 200,
  });
}

/**
 * Open / mine / overdue counts for the sidebar badge and the dashboard. One query (open tasks are few: they are
 * worked down daily), memoised per request so the layout and the page share it.
 */
export const countOpenTasks = cache(async (ctx: TenantContext) => {
  if (!can(ctx, "followup.read")) return { open: 0, mine: 0, overdue: 0 };
  const today = new Date(`${todayIn(ctx.timezone)}T00:00:00Z`);
  const rows = await tenantDb(ctx.tenantId).followUpTask.findMany({
    where: { ...visibilityFilter(ctx), status: { in: OPEN } },
    select: { assignedToMembershipId: true, dueDate: true },
  });
  return {
    open: rows.length,
    mine: rows.filter((r) => r.assignedToMembershipId === ctx.membershipId).length,
    overdue: rows.filter((r) => r.dueDate < today).length,
  };
});

export async function getTask(ctx: TenantContext, taskId: string) {
  assertPermission(ctx, "followup.read");
  const db = tenantDb(ctx.tenantId);
  const task = await db.followUpTask.findFirst({
    where: { id: taskId, ...visibilityFilter(ctx) },
    include: {
      patient: { select: { id: true, firstName: true, lastName: true, phone: true, email: true, patientNumber: true } },
      assignedTo: { select: { id: true, user: { select: { fullName: true } } } },
      contacts: { orderBy: { contactedAt: "desc" } },
    },
  });
  if (!task) throw notFound("Zadatak nije pronađen.");
  const [consents, appointment] = await Promise.all([
    db.patientConsent.findMany({ where: { patientId: task.patientId }, orderBy: { recordedAt: "asc" } }),
    task.appointmentId ? db.appointment.findUnique({ where: { id: task.appointmentId }, select: { id: true, startsAt: true } }) : null,
  ]);
  const latest: Record<string, boolean> = {};
  for (const c of consents) latest[c.type] = c.granted;
  const contactors = await db.membership.findMany({
    where: { userId: { in: [...new Set(task.contacts.map((c) => c.contactedById))] } },
    select: { userId: true, user: { select: { fullName: true } } },
  });
  return {
    task,
    appointment,
    consents: { reminders_sms: !!latest.reminders_sms, reminders_email: !!latest.reminders_email, marketing: !!latest.marketing },
    contactorNames: Object.fromEntries(contactors.map((m) => [m.userId, m.user.fullName])),
  };
}

async function assertAssignee(ctx: TenantContext, membershipId: string | null) {
  if (!membershipId) return;
  const m = await tenantDb(ctx.tenantId).membership.findUnique({ where: { id: membershipId }, select: { status: true } });
  if (!m || m.status !== "active") throw validationError({ assignedToMembershipId: "Zaposleni nije pronađen ili nije aktivan." });
}

async function notifyAssignee(ctx: TenantContext, tx: { notification: { create: (a: { data: Prisma.NotificationUncheckedCreateInput }) => PromiseLike<unknown> } }, taskId: string, membershipId: string | null) {
  if (!membershipId || membershipId === ctx.membershipId) return;
  await tx.notification.create({
    data: {
      tenantId: ctx.tenantId, recipientMembershipId: membershipId, kind: "followup.assigned",
      title: "Dodeljen vam je zadatak praćenja pacijenta", body: `Dodelio: ${ctx.userName}`, link: `/follow-up/${taskId}`,
    },
  });
}

export async function createManualTask(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "followup.manage");
  const input = parseInput(manualTaskSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const patient = await db.patient.findUnique({ where: { id: input.patientId }, select: { archivedAt: true } });
  if (!patient) throw validationError({ patientId: "Pacijent nije pronađen." });
  if (patient.archivedAt) throw validationError({ patientId: "Pacijent je arhiviran." });
  await assertAssignee(ctx, input.assignedToMembershipId);
  return db.$transaction(async (tx) => {
    const t = await tx.followUpTask.create({
      data: {
        tenantId: ctx.tenantId, patientId: input.patientId, kind: "manual", reason: input.reason, priority: input.priority,
        dueDate: new Date(`${input.dueDate}T00:00:00Z`), assignedToMembershipId: input.assignedToMembershipId,
        status: input.assignedToMembershipId ? "assigned" : "pending", createdById: ctx.userId,
      },
    });
    await notifyAssignee(ctx, tx, t.id, input.assignedToMembershipId);
    await audit(ctx, { action: "followup.created", entityType: "FollowUpTask", entityId: t.id, metadata: { patientId: input.patientId } }, tx);
    return t;
  });
}

async function openTaskOrThrow(ctx: TenantContext, taskId: string) {
  const t = await tenantDb(ctx.tenantId).followUpTask.findFirst({ where: { id: taskId, ...visibilityFilter(ctx) } });
  if (!t) throw notFound("Zadatak nije pronađen.");
  return t;
}

export async function assignTask(ctx: TenantContext, taskId: string, membershipId: string | null) {
  assertPermission(ctx, "followup.manage");
  const t = await openTaskOrThrow(ctx, taskId);
  if (!OPEN.includes(t.status)) throw conflict("Zatvoren zadatak se ne može dodeliti.");
  await assertAssignee(ctx, membershipId);
  const db = tenantDb(ctx.tenantId);
  await db.$transaction(async (tx) => {
    await tx.followUpTask.update({
      where: { id: taskId },
      data: { assignedToMembershipId: membershipId, status: t.status === "contacted" ? "contacted" : membershipId ? "assigned" : "pending" },
    });
    await notifyAssignee(ctx, tx, taskId, membershipId);
    await audit(ctx, { action: "followup.assigned", entityType: "FollowUpTask", entityId: taskId, metadata: { membershipId } }, tx);
  });
}

/** Log a contact attempt. "rescheduled" closes the task; other outcomes mark it as contacted. */
export async function addContact(ctx: TenantContext, taskId: string, raw: unknown, now = new Date()) {
  assertPermission(ctx, "followup.manage");
  const input = parseInput(contactSchema, raw);
  const t = await openTaskOrThrow(ctx, taskId);
  if (!OPEN.includes(t.status)) throw conflict("Zadatak je zatvoren.");
  const db = tenantDb(ctx.tenantId);
  await db.$transaction(async (tx) => {
    await tx.followUpContact.create({ data: { tenantId: ctx.tenantId, taskId, ...input, contactedById: ctx.userId, contactedAt: now } });
    const closes = input.outcome === "rescheduled";
    await tx.followUpTask.update({
      where: { id: taskId },
      data: closes
        ? { status: "rescheduled", resolvedAt: now, statusChangedAt: now, resolutionNote: "Zakazan termin nakon kontakta." }
        : { status: "contacted", statusChangedAt: now, assignedToMembershipId: t.assignedToMembershipId ?? (ctx.support ? null : ctx.membershipId) },
    });
    await audit(ctx, { action: "followup.contacted", entityType: "FollowUpTask", entityId: taskId, metadata: { channel: input.channel, outcome: input.outcome } }, tx);
  });
}

export async function closeTask(ctx: TenantContext, taskId: string, raw: unknown, now = new Date()) {
  assertPermission(ctx, "followup.manage");
  const input = parseInput(closeTaskSchema, raw);
  const t = await openTaskOrThrow(ctx, taskId);
  if (!OPEN.includes(t.status)) throw conflict("Zadatak je već zatvoren.");
  await tenantDb(ctx.tenantId).$transaction(async (tx) => {
    await tx.followUpTask.update({ where: { id: taskId }, data: { status: input.status, resolvedAt: now, statusChangedAt: now, resolutionNote: input.note } });
    await audit(ctx, { action: "followup.status_changed", entityType: "FollowUpTask", entityId: taskId, metadata: { from: t.status, to: input.status } }, tx);
  });
}

export async function reopenTask(ctx: TenantContext, taskId: string, now = new Date()) {
  assertPermission(ctx, "followup.manage");
  const t = await openTaskOrThrow(ctx, taskId);
  if (OPEN.includes(t.status)) return;
  await tenantDb(ctx.tenantId).$transaction(async (tx) => {
    await tx.followUpTask.update({
      where: { id: taskId },
      data: { status: t.assignedToMembershipId ? "assigned" : "pending", resolvedAt: null, statusChangedAt: now, resolutionNote: null, autoResolved: false },
    });
    await audit(ctx, { action: "followup.status_changed", entityType: "FollowUpTask", entityId: taskId, metadata: { from: t.status, to: "reopened" } }, tx);
  });
}

export async function openTasksForPatient(ctx: TenantContext, patientId: string) {
  if (!can(ctx, "followup.read")) return [];
  return tenantDb(ctx.tenantId).followUpTask.findMany({
    where: { patientId, status: { in: OPEN }, ...visibilityFilter(ctx) },
    orderBy: { dueDate: "asc" },
    select: { id: true, reason: true, dueDate: true, priority: true, kind: true },
  });
}

// ── Notifications ────────────────────────────────────────────────────────────

export async function listNotifications(ctx: TenantContext, limit = 30) {
  return tenantDb(ctx.tenantId).notification.findMany({
    where: { recipientMembershipId: ctx.membershipId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function unreadNotificationCount(ctx: TenantContext) {
  return tenantDb(ctx.tenantId).notification.count({ where: { recipientMembershipId: ctx.membershipId, readAt: null } });
}

export async function markNotificationsRead(ctx: TenantContext, now = new Date()) {
  await tenantDb(ctx.tenantId).notification.updateMany({ where: { recipientMembershipId: ctx.membershipId, readAt: null }, data: { readAt: now } });
}

// ── Clinic settings for follow-up rules ──────────────────────────────────────

export async function updateFollowUpSettings(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "clinic.settings.manage");
  const input = parseInput(followUpSettingsSchema, raw);
  await tenantDb(ctx.tenantId).$transaction(async (tx) => {
    // Force a fresh engine run with the new rules on next inbox view.
    await tx.tenantSettings.update({ where: { tenantId: ctx.tenantId }, data: { ...input, followUpLastRunAt: null } });
    await audit(ctx, { action: "tenant.settings_updated", entityType: "Tenant", entityId: ctx.tenantId, metadata: { fields: Object.keys(input) } }, tx);
  });
}
