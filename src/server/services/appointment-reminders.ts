import type { ReminderStatus } from "@prisma/client";
import { assertPermission, type TenantContext } from "../auth/context";
import { prisma } from "../db/client";
import { tenantDb } from "../db/tenant-db";
import { activeModules } from "../modules";
import { subscriptionEntitlements } from "../plans";
import { planAppointmentReminder, reminderDay, type ReminderPlan } from "@/lib/reminders/appointment-reminder";
import type { TemplateMessage } from "../whatsapp/client";

/**
 * Daily WhatsApp reminders for tomorrow's appointments, for clinics whose `whatsapp_reminders` module is active
 * (approved by the platform and switched on by the owner). Each reminder is claimed in the database before it is
 * sent, so a repeated or overlapping run never sends a second one; skipped appointments are recorded with the reason.
 */

const CHANNEL = "whatsapp";
const UNIQUE_VIOLATION = "P2002";
const MAX_ERROR_LENGTH = 500;

export interface ReminderDeps {
  sendTemplate: (message: TemplateMessage) => Promise<{ messageId: string }>;
  now: Date;
}

export interface ReminderRunResult {
  sent: number;
  skipped: number;
  failed: number;
}

const emptyResult = (): ReminderRunResult => ({ sent: 0, skipped: 0, failed: 0 });

/** Every active clinic with the module; one clinic's failure never stops the others. */
export async function sendDueWhatsAppReminders(deps: ReminderDeps): Promise<ReminderRunResult & { clinics: number }> {
  const tenants = await prisma.tenant.findMany({
    where: { status: "active", vertical: "dental", modules: { some: { module: "whatsapp_reminders", available: true, enabled: true } } },
    select: { id: true },
  });
  const total = { ...emptyResult(), clinics: 0 };
  for (const { id } of tenants) {
    try {
      if (!(await hasActiveReminderModule(id))) continue;
      const result = await sendWhatsAppRemindersForTenant(id, deps);
      total.clinics += 1;
      total.sent += result.sent;
      total.skipped += result.skipped;
      total.failed += result.failed;
    } catch {
      total.failed += 1;
      console.error("[reminders] clinic run failed", { tenantId: id });
    }
  }
  return total;
}

export async function hasActiveReminderModule(tenantId: string): Promise<boolean> {
  const [tenant, moduleRows, subscription] = await Promise.all([
    prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { vertical: true } }),
    prisma.tenantModule.findMany({ where: { tenantId } }),
    prisma.subscription.findUnique({ where: { tenantId } }),
  ]);
  return activeModules(tenant.vertical, moduleRows, subscriptionEntitlements(subscription).modules).has("whatsapp_reminders");
}

/** Tomorrow's appointments of one clinic (callers check the module first). */
export async function sendWhatsAppRemindersForTenant(tenantId: string, deps: ReminderDeps): Promise<ReminderRunResult> {
  const db = tenantDb(tenantId);
  const [tenant, settings] = await Promise.all([
    prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { name: true } }),
    db.tenantSettings.findUniqueOrThrow({ where: { tenantId }, select: { timezone: true } }),
  ]);
  const day = reminderDay(deps.now, settings.timezone);
  const appointments = await db.appointment.findMany({
    where: { startsAt: { gte: day.start, lt: day.end } },
    select: { id: true, startsAt: true, status: true, patientId: true, patient: { select: { phone: true } } },
    orderBy: { startsAt: "asc" },
  });
  const consenting = await patientsWithReminderConsent(tenantId, [...new Set(appointments.map((a) => a.patientId))]);
  const result = emptyResult();
  for (const appointment of appointments) {
    const plan = planAppointmentReminder({
      startsAt: appointment.startsAt,
      status: appointment.status,
      patientPhone: appointment.patient.phone,
      hasReminderConsent: consenting.has(appointment.patientId),
      clinicName: tenant.name,
      timeZone: settings.timezone,
    });
    const outcome = await carryOut(tenantId, appointment, plan, deps);
    if (outcome) result[outcome] += 1;
  }
  return result;
}

/** Patients whose latest `reminders_sms` consent is a grant. */
async function patientsWithReminderConsent(tenantId: string, patientIds: string[]): Promise<Set<string>> {
  if (patientIds.length === 0) return new Set();
  const rows = await tenantDb(tenantId).patientConsent.findMany({
    where: { patientId: { in: patientIds }, type: "reminders_sms" },
    orderBy: { recordedAt: "desc" },
    select: { patientId: true, granted: true },
  });
  const latest = new Map<string, boolean>();
  for (const row of rows) if (!latest.has(row.patientId)) latest.set(row.patientId, row.granted);
  return new Set([...latest].filter(([, granted]) => granted).map(([patientId]) => patientId));
}

type Outcome = keyof ReminderRunResult;

/** Null when there is nothing to do or an earlier run already handled this appointment at this start time. */
async function carryOut(
  tenantId: string,
  appointment: { id: string; startsAt: Date },
  plan: ReminderPlan,
  deps: ReminderDeps,
): Promise<Outcome | null> {
  if (plan.kind === "ignore") return null;
  const claimedId = await claim(tenantId, appointment, plan.kind === "skip" ? "skipped" : "sending", plan.kind === "skip" ? plan.reason : null);
  if (!claimedId || plan.kind === "skip") return claimedId ? "skipped" : null;
  const db = tenantDb(tenantId);
  try {
    const { messageId } = await deps.sendTemplate({ toDigits: plan.toDigits, parameters: plan.templateParameters });
    await db.appointmentReminder.update({ where: { id: claimedId }, data: { status: "sent", providerMessageId: messageId } });
    return "sent";
  } catch (error) {
    const lastError = (error instanceof Error ? error.message : "unknown error").slice(0, MAX_ERROR_LENGTH);
    await db.appointmentReminder.update({ where: { id: claimedId }, data: { status: "failed", lastError } });
    return "failed";
  }
}

/** Creates the reminder row; null when it already exists (unique per appointment, channel and start time). */
async function claim(
  tenantId: string,
  appointment: { id: string; startsAt: Date },
  status: ReminderStatus,
  skipReason: string | null,
): Promise<string | null> {
  try {
    const row = await tenantDb(tenantId).appointmentReminder.create({
      data: { tenantId, appointmentId: appointment.id, channel: CHANNEL, appointmentStartsAt: appointment.startsAt, status, skipReason },
      select: { id: true },
    });
    return row.id;
  } catch (error) {
    if ((error as { code?: string })?.code === UNIQUE_VIOLATION) return null;
    throw error;
  }
}

/** The WhatsApp reminder for the appointment's current start time; null when none was made yet. */
export async function getAppointmentReminder(ctx: TenantContext, appointment: { id: string; startsAt: Date }) {
  assertPermission(ctx, "appointments.read");
  return tenantDb(ctx.tenantId).appointmentReminder.findFirst({
    where: { appointmentId: appointment.id, channel: CHANNEL, appointmentStartsAt: appointment.startsAt },
    select: { status: true, skipReason: true, updatedAt: true },
  });
}
