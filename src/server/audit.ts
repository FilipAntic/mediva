import { prisma } from "./db/client";
import type { TenantContext } from "./auth/context";
import type { Prisma } from "@prisma/client";

/**
 * Audit actions. Keep metadata free of health data: identifiers and changed field NAMES only.
 */
export type AuditAction =
  | "auth.login"
  | "auth.login_failed"
  | "auth.login_throttled"
  | "auth.logout"
  | "auth.password_set"
  | "auth.password_reset_requested"
  | "tenant.created"
  | "tenant.settings_updated"
  | "staff.invited"
  | "staff.invite_resent"
  | "staff.updated"
  | "staff.status_changed"
  | "role.created"
  | "role.updated"
  | "role.deleted"
  | "patient.created"
  | "patient.updated"
  | "patient.viewed"
  | "patient.archived"
  | "patient.restored"
  | "patient.medical_viewed"
  | "patient.medical_updated"
  | "patient.consent_recorded"
  | "appointment.created"
  | "appointment.updated"
  | "appointment.status_changed"
  | "schedule.provider_saved"
  | "schedule.resource_saved"
  | "schedule.type_saved"
  | "clinical.chart_entry_added"
  | "clinical.chart_entry_status"
  | "plan.created"
  | "plan.updated"
  | "plan.status_changed"
  | "plan.item_added"
  | "plan.item_updated"
  | "plan.item_status_changed"
  | "visit.started"
  | "visit.closed"
  | "visit.viewed"
  | "note.draft_saved"
  | "note.signed"
  | "note.amended"
  | "treatment.recorded"
  | "treatment.voided"
  | "document.upload_started"
  | "document.uploaded"
  | "document.rejected"
  | "document.accessed"
  | "document.archived"
  | "payment.recorded"
  | "payment.voided"
  | "catalog.procedure_saved"
  | "tenant.ai_dictation_changed"
  | "ai.transcribed"
  | "ai.transcription_failed"
  | "ai.extracted"
  | "ai.extraction_failed"
  | "followup.generated"
  | "followup.created"
  | "followup.assigned"
  | "followup.contacted"
  | "followup.status_changed"
  | "tenant.modules_changed"
  | "platform.tenant_created"
  | "platform.owner_invite_resent"
  | "platform.tenant_status_changed"
  | "platform.tenant_plan_changed"
  | "platform.mfa_enrolled"
  | "platform.passkey_enrolled"
  | "platform.passkey_removed"
  | "platform.admin_changed"
  | "location.created"
  | "location.updated"
  | "location.status_changed"
  | "location.primary_changed"
  | "payment.fiscal_recorded"
  | "expense.recorded"
  | "expense.voided"
  | "report.exported"
  | "platform.lead_received"
  | "platform.lead_updated"
  | "platform.leads_purged"
  | "platform.upgrade_request_updated"
  | "subscription.upgrade_requested"
  | "tenant.self_registered"
  | "site.saved"
  | "site.published"
  | "site.hidden"
  | "site.request_received"
  | "site.request_handled"
  | "site.photo_added"
  | "site.photo_removed"
  | "lab.protocol_created"
  | "lab.protocol_cancelled"
  | "lab.protocol_updated"
  | "lab.analysis_added"
  | "lab.analysis_cancelled"
  | "lab.result_saved"
  | "lab.analysis_done"
  | "lab.analysis_reopened"
  | "lab.catalog_changed"
  | "lab.result_emailed"
  | "lab.settings_saved"
  | "lab.biohem_imported"
  | "google_calendar.connected"
  | "google_calendar.disconnected";

/** Minimal shape so both the base client and tenant-scoped transaction clients are accepted. */
type Db = { auditLog: { create(args: { data: Prisma.AuditLogUncheckedCreateInput }): PromiseLike<unknown> } };

export interface AuditEntry {
  action: AuditAction;
  entityType?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
}

/** Write an audit entry in the context of a tenant user. Pass `db` to join a transaction. */
export async function audit(ctx: TenantContext, entry: AuditEntry, db: Db = prisma): Promise<void> {
  await db.auditLog.create({
    data: {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata,
      ip: ctx.ip ?? null,
      userAgent: ctx.userAgent?.slice(0, 300) ?? null,
    },
  });
}

/** Audit entry outside a tenant context (login attempts, platform operations). */
export async function auditSystem(
  entry: AuditEntry & { tenantId?: string | null; actorUserId?: string | null; ip?: string | null; userAgent?: string | null },
): Promise<void> {
  await prisma.auditLog.create({
    data: {
      tenantId: entry.tenantId ?? null,
      actorUserId: entry.actorUserId ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata,
      ip: entry.ip ?? null,
      userAgent: entry.userAgent?.slice(0, 300) ?? null,
    },
  });
}

/** Names of fields whose values differ (for audit metadata — never the values themselves). */
export function changedFields<T extends Record<string, unknown>>(before: T, after: Partial<T>): string[] {
  return Object.keys(after).filter((k) => {
    const a = before[k];
    const b = after[k as keyof T];
    if (a instanceof Date || b instanceof Date) {
      return (a instanceof Date ? a.getTime() : a) !== (b instanceof Date ? b.getTime() : b);
    }
    return (a ?? null) !== (b ?? null);
  });
}
