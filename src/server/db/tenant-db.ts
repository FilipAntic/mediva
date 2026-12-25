import { Prisma } from "@prisma/client";
import { prisma } from "./client";

/** Models that carry a `tenantId` column and must always be scoped. */
export const TENANT_MODELS = new Set<string>([
  "TenantSettings",
  "TenantCounter",
  "Membership",
  "Role",
  "RolePermission",
  "MembershipRole",
  "Patient",
  "PatientMedicalProfile",
  "PatientConsent",
  "Provider",
  "Resource",
  "Location",
  "Expense",
  "AppointmentType",
  "Appointment",
  "AuditLog",
  "Procedure",
  "OdontogramEntry",
  "TreatmentPlan",
  "TreatmentPlanItem",
  "Visit",
  "ClinicalNote",
  "ClinicalNoteVersion",
  "Treatment",
  "MedicalDocument",
  "UpgradeRequest",
  "ClinicSite",
  "SiteRequest",
  "SitePhoto",
  "Payment",
  "AITranscription",
  "AIExtraction",
  "FollowUpTask",
  "FollowUpContact",
  "Notification",
  "LabTestType",
  "LabCommentTemplate",
  "LabOrganism",
  "LabAntibiotic",
  "LabProtocol",
  "LabAnalysis",
  "LabIsolate",
  "LabSusceptibilityResult",
  "GoogleCalendarConnection",
  "CalendarSyncJob",
  "AppointmentReminder",
  "GuidePreferences",
  "GuideSeenItem",
]);

const WHERE_OPS = new Set([
  "findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany",
  "update", "updateMany", "updateManyAndReturn", "delete", "deleteMany",
  "count", "aggregate", "groupBy",
]);

export class TenantScopeViolation extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TenantScopeViolation";
  }
}

function withTenantData<T extends Record<string, unknown>>(data: T, tenantId: string): T {
  if ("tenantId" in data && data.tenantId !== undefined && data.tenantId !== tenantId) {
    throw new TenantScopeViolation("Attempted to write a row for a different tenant");
  }
  if ("tenant" in data) {
    throw new TenantScopeViolation("Use scalar tenantId (injected automatically), not the `tenant` relation");
  }
  return { ...data, tenantId };
}

/**
 * Prisma client scoped to one tenant. Every query on a tenant-owned model gets
 * `tenantId` injected into `where` (reads/updates/deletes) or `data` (creates).
 *
 * Defense in depth: composite foreign keys (tenantId, id) in the schema prevent
 * cross-tenant links, and services additionally verify referenced records.
 *
 * Limitations (by design — keep services simple):
 * - `$queryRaw` / `$executeRaw` are NOT scoped; always include tenantId explicitly.
 * - Nested writes inherit the parent's tenantId through composite relations.
 */
export function tenantDb(tenantId: string) {
  if (!tenantId) throw new TenantScopeViolation("tenantId is required");
  return prisma.$extends({
    name: "tenant-scope",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!model || !TENANT_MODELS.has(model)) return query(args);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const a = (args ?? {}) as any;
          if (WHERE_OPS.has(operation)) {
            if (a.where?.tenantId !== undefined && a.where.tenantId !== tenantId) {
              throw new TenantScopeViolation(`Cross-tenant ${operation} on ${model}`);
            }
            a.where = { ...(a.where ?? {}), tenantId };
          } else if (operation === "create") {
            a.data = withTenantData(a.data, tenantId);
          } else if (operation === "createMany" || operation === "createManyAndReturn") {
            a.data = Array.isArray(a.data)
              ? a.data.map((d: Record<string, unknown>) => withTenantData(d, tenantId))
              : withTenantData(a.data, tenantId);
          } else if (operation === "upsert") {
            a.where = { ...(a.where ?? {}), tenantId };
            a.create = withTenantData(a.create, tenantId);
          } else {
            throw new TenantScopeViolation(`Unsupported operation ${operation} on tenant model ${model}`);
          }
          return query(a);
        },
      },
    },
  });
}

export type TenantDb = ReturnType<typeof tenantDb>;
export type TenantTx = Parameters<Parameters<TenantDb["$transaction"]>[0]>[0];

export { Prisma };
