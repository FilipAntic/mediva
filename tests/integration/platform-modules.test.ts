import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { resolveTenantContext } from "@/server/auth/tenant-context";
import { createPatient } from "@/server/services/patients";
import { getPatientFinance, recordPayment } from "@/server/services/finance";
import { recordTreatment, startVisit } from "@/server/services/clinical/visits";
import { setAiDictation } from "@/server/services/clinical/dictation";
import { generateFollowUps } from "@/server/services/followup/engine";
import {
  getClinicModules, onboardTenant, platformContextFor, setClinicModules, setTenantPlan, setTenantStatus,
  listTenantsForPlatform, type PlatformContext,
} from "@/server/services/platform";
import type { IdentityAdmin } from "@/server/services/staff";
import { activeModules, moduleStates } from "@/server/modules";
import { createTestClinic, createUser, ctxFor, expectAppError, patientInput, type TestClinic } from "../helpers";

const DAY = 86_400_000;

function fakeIdp() {
  const invited: string[] = [];
  const idp: IdentityAdmin & { invited: string[] } = {
    invited,
    async inviteUser(email) {
      invited.push(email);
      return { userId: randomUUID() };
    },
  };
  return idp;
}

let P: PlatformContext;
beforeAll(async () => {
  const admin = await createUser("Platform Admin");
  await prisma.user.update({ where: { id: admin.id }, data: { isPlatformAdmin: true } });
  P = await platformContextFor(admin.id);
});

describe("module catalog", () => {
  it("defaults apply when no rows exist, and a module needs its required module", () => {
    expect([...activeModules("dental", [])].sort()).toEqual(["ai_dictation", "business", "clinical", "documents", "finance", "followup", "website"]);
    const s = moduleStates("dental", [{ module: "clinical", available: true, enabled: false }]);
    expect(s.find((m) => m.module === "ai_dictation")).toMatchObject({ available: true, enabled: true, active: false });
  });
});

describe("laboratory institution", () => {
  it("owner of a laboratory gets lab permissions and none of the dental-only ones", async () => {
    const lab = await createTestClinic("Lab test");
    await prisma.tenant.update({ where: { id: lab.tenantId }, data: { vertical: "laboratory" } });

    const owner = await ctxFor(lab.owner.userId, lab.tenantId);

    expect(owner.vertical).toBe("laboratory");
    expect(owner.modules.has("laboratory")).toBe(true);
    expect(owner.modules.has("clinical")).toBe(false);
    expect(owner.permissions.has("lab.write")).toBe(true);
    expect(owner.permissions.has("clinical.read")).toBe(false);
  });

  it("a dental clinic never gets lab permissions, even for a role that lists them", async () => {
    const dental = await createTestClinic("Dental bez laba");

    const owner = await ctxFor(dental.owner.userId, dental.tenantId);

    expect(owner.modules.has("laboratory")).toBe(false);
    expect(owner.permissions.has("lab.read")).toBe(false);
  });
});

describe("module enforcement", () => {
  let C: TestClinic;
  beforeAll(async () => {
    C = await createTestClinic("Moduli test");
  });
  const refresh = async (ctx: { userId: string }) => ctxFor(ctx.userId, C.tenantId);

  it("switching finance off removes finance permissions server-side for every role, including the owner", async () => {
    const p = (await createPatient(C.owner, patientInput({ firstName: "Modul" }))).id;
    await setClinicModules(C.owner, ["clinical", "documents", "followup"]); // finance off
    const owner = await refresh(C.owner);
    const reception = await refresh(C.receptionist);
    expect(owner.permissions.has("finance.read")).toBe(false);
    expect(owner.modules.has("finance")).toBe(false);
    await expectAppError(getPatientFinance(owner, p), "FORBIDDEN");
    await expectAppError(recordPayment(reception, p, { amount: "100", method: "cash" }), "FORBIDDEN");
    // Back on → everything returns (role permissions were never deleted).
    await setClinicModules(owner, ["clinical", "documents", "followup", "finance"]);
    expect((await refresh(C.receptionist)).permissions.has("finance.write")).toBe(true);
    const log = await tenantDb(C.tenantId).auditLog.findMany({ where: { action: "tenant.modules_changed" } });
    expect(log).toHaveLength(2);
  });

  it("only clinic managers can switch modules, and only modules the platform made available", async () => {
    await expectAppError(setClinicModules(C.receptionist, []), "FORBIDDEN");
    await setTenantPlan(P, C.tenantId, { plan: "business", status: "active", modules: ["clinical", "documents", "finance", "followup"] }); // no AI
    const owner = await refresh(C.owner);
    expect(owner.modules.has("ai_dictation")).toBe(false);
    await expectAppError(setAiDictation(owner, true, true), "FORBIDDEN");
    // The platform switch wins over the owner's choice; the owner's choice is remembered.
    await setTenantPlan(P, C.tenantId, { plan: "business", status: "active", modules: ["clinical", "documents", "followup"] }); // finance not available
    const states = await getClinicModules(await refresh(C.owner));
    expect(states.find((m) => m.module === "finance")).toMatchObject({ available: false, enabled: true, active: false });
    await setClinicModules(await refresh(C.owner), ["clinical", "documents", "followup", "finance"]); // trying to enable has no effect
    expect((await refresh(C.owner)).modules.has("finance")).toBe(false);
    await setTenantPlan(P, C.tenantId, { plan: "business", status: "active", modules: ["clinical", "documents", "finance", "followup", "ai_dictation"] });
    expect((await refresh(C.owner)).modules.has("finance")).toBe(true);
  });

  it("the follow-up engine skips rules of switched-off modules and does not auto-close their tasks", async () => {
    const p = (await createPatient(C.owner, patientInput({ firstName: "Dužnik" }))).id;
    const v = await startVisit(await refresh(C.dentist), p, { providerId: C.providerId }, new Date(Date.now() - 20 * DAY));
    await recordTreatment(await refresh(C.dentist), v.id, { description: "Usluga", price: "3000" }, new Date(Date.now() - 20 * DAY));
    await generateFollowUps(C.tenantId);
    const db = tenantDb(C.tenantId);
    expect(await db.followUpTask.findFirst({ where: { patientId: p, kind: "unpaid_balance" } })).toMatchObject({ status: "pending" });

    await setClinicModules(await refresh(C.owner), ["clinical", "documents", "followup"]); // finance off
    await generateFollowUps(C.tenantId);
    // Balance unknown to the engine now — the task must NOT be closed as "paid".
    expect(await db.followUpTask.findFirst({ where: { patientId: p, kind: "unpaid_balance" } })).toMatchObject({ status: "pending" });

    await setClinicModules(await refresh(C.owner), ["clinical", "documents", "finance"]); // follow-up off
    const before = await db.tenantSettings.findUniqueOrThrow({ where: { tenantId: C.tenantId } });
    expect(await generateFollowUps(C.tenantId)).toEqual({ created: 0, updated: 0, resolved: 0 });
    const after = await db.tenantSettings.findUniqueOrThrow({ where: { tenantId: C.tenantId } });
    expect(after.followUpLastRunAt).toEqual(before.followUpLastRunAt);
    expect((await refresh(C.receptionist)).permissions.has("followup.read")).toBe(false);
    await setClinicModules(await refresh(C.owner), ["clinical", "documents", "finance", "followup"]);
  });
});

describe("platform operator", () => {
  it("is refused for normal users (even clinic owners)", async () => {
    const C = await createTestClinic("Nije platforma");
    await expectAppError(platformContextFor(C.owner.userId), "FORBIDDEN");
  });

  it("onboards a clinic: new owner is invited, modules follow the chosen package", async () => {
    const idp = fakeIdp();
    const slug = `p-${randomUUID().slice(0, 8)}`;
    const email = `${slug}@test.medora.local`;
    const { tenant, invited } = await onboardTenant(P, {
      name: "Ordinacija Novi", slug, plan: "pro", ownerEmail: email, ownerName: "Nova Vlasnica", ownerTitle: "dr stom.",
      ownerIsProvider: "on", modules: ["clinical", "finance"],
    }, idp, "https://app.test");
    expect(invited).toBe(true);
    expect(idp.invited).toEqual([email]);
    const t = await prisma.tenant.findUniqueOrThrow({ where: { id: tenant.id }, include: { modules: true, subscription: true } });
    expect(t.subscription?.plan).toBe("pro");
    expect([...activeModules(t.vertical, t.modules)].sort()).toEqual(["clinical", "finance"]);
    const m = await prisma.membership.findFirstOrThrow({ where: { tenantId: tenant.id } });
    expect(m.status).toBe("invited"); // active after setting a password
    expect(await prisma.provider.count({ where: { tenantId: tenant.id } })).toBe(1);
    expect(await prisma.auditLog.count({ where: { tenantId: tenant.id, action: "platform.tenant_created", actorUserId: P.userId } })).toBe(1);

    const labSlug = `lab-${randomUUID().slice(0, 8)}`;
    const { tenant: lab } = await onboardTenant(P, {
      name: "Laboratorija Novi", slug: labSlug, plan: "business", vertical: "laboratory",
      ownerEmail: `lab-${labSlug}@test.medora.local`, ownerName: "Lab Vlasnik", modules: ["laboratory", "finance", "clinical"],
    }, fakeIdp(), "https://app.test");
    const labRow = await prisma.tenant.findUniqueOrThrow({ where: { id: lab.id }, include: { modules: true } });
    expect(labRow.vertical).toBe("laboratory");
    expect([...activeModules(labRow.vertical, labRow.modules)].sort()).toEqual(["finance", "laboratory"]);

    const dup = await expectAppError(onboardTenant(P, { name: "X", slug, ownerEmail: "x@test.medora.local", ownerName: "X" }, idp, ""), "CONFLICT");
    expect(dup.fieldErrors?.slug).toBeTruthy();
    expect(idp.invited).toHaveLength(1); // no invitation for a rejected clinic
  });

  it("an existing Mediva user becomes owner of the new clinic without a new invitation", async () => {
    const existing = await createUser("Postojeći Doktor");
    const idp = fakeIdp();
    const { tenant, invited } = await onboardTenant(P, {
      name: "Druga ordinacija", slug: `p-${randomUUID().slice(0, 8)}`, ownerEmail: existing.email, ownerName: existing.fullName, modules: [],
    }, idp, "");
    expect(invited).toBe(false);
    expect(idp.invited).toHaveLength(0);
    const ctx = await ctxFor(existing.id, tenant.id);
    expect(ctx.roleKeys).toContain("owner");
    expect(ctx.modules.size).toBe(0); // core only
    expect(ctx.permissions.has("patients.read")).toBe(true);
    expect(ctx.permissions.has("clinical.read")).toBe(false);
  });

  it("suspending a clinic blocks every member (reason required); reactivating restores access", async () => {
    const C = await createTestClinic("Suspenzija");
    await expectAppError(setTenantStatus(P, C.tenantId, { status: "suspended" }), "VALIDATION");
    await setTenantStatus(P, C.tenantId, { status: "suspended", reason: "Neplaćena pretplata" });
    expect((await resolveTenantContext(C.owner.userId, C.tenantId)).kind).toBe("no_access");
    expect((await resolveTenantContext(C.receptionist.userId, C.tenantId)).kind).toBe("no_access");
    await expectAppError(setTenantStatus(P, C.tenantId, { status: "suspended", reason: "opet" }), "CONFLICT");
    await setTenantStatus(P, C.tenantId, { status: "active" });
    expect((await resolveTenantContext(C.owner.userId, C.tenantId)).kind).toBe("ok");
    const t = await prisma.tenant.findUniqueOrThrow({ where: { id: C.tenantId } });
    expect(t.statusReason).toBeNull();
  });

  it("the clinic list holds only metadata and counts — no patient records", async () => {
    const C = await createTestClinic("Lista");
    await createPatient(C.owner, patientInput({ firstName: "Tajna", lastName: "Pacijentkinja" }));
    const list = await listTenantsForPlatform(P);
    const row = list.find((t) => t.id === C.tenantId)!;
    expect(row.patients).toBe(1);
    expect(JSON.stringify(list)).not.toContain("Pacijentkinja");
  });
});
