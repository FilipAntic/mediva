import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { TENANT_MODELS } from "@/server/db/tenant-db";

/**
 * Safety net: every model with a `tenantId` column must be scoped by tenantDb(), except the few that are
 * deliberately accessed only with an explicit tenantId by platform/system code.
 */
const DELIBERATE_EXCEPTIONS = new Set([
  "AuditLog",     // written via audit()/auditSystem() with explicit tenantId; tenantId is nullable (platform events)
  "TenantModule", // read by the context resolver / platform service with explicit tenantId
  "Subscription", // read by the context resolver / platform service with explicit tenantId; written by the platform
  "ProductEvent", // analytics written by server code with explicit (nullable) tenantId; no patient data
  "SupportSession", // platform admin support access, created and checked by platform code with explicit tenantId
]);

describe("tenant scoping", () => {
  it("every tenant-owned model is covered by tenantDb()", () => {
    const owned = Prisma.dmmf.datamodel.models.filter((m) => m.fields.some((f) => f.name === "tenantId")).map((m) => m.name);
    const missing = owned.filter((m) => !TENANT_MODELS.has(m) && !DELIBERATE_EXCEPTIONS.has(m));
    expect(missing).toEqual([]);
  });
});
