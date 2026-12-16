import { beforeAll, describe, expect, it } from "vitest";
import { createPatient, getPatient, listPatients, updateMedicalProfile, updatePatient } from "@/server/services/patients";
import { createAppointment, listAppointments } from "@/server/services/scheduling/appointments";
import { getClinicSettings, saveResource } from "@/server/services/settings";
import { createRole, deleteRole, inviteStaff, listRoles, listStaff, setStaffStatus, updateRole, updateStaff } from "@/server/services/staff";
import { listAuditLog } from "@/server/services/audit-log";
import { resolveTenantContext } from "@/server/auth/tenant-context";
import { prisma } from "@/server/db/client";
import { createTestClinic, createUser, expectAppError, patientInput, type TestClinic } from "../helpers";
import type { IdentityAdmin } from "@/server/services/staff";

let C: TestClinic;
let patientId: string;

beforeAll(async () => {
  C = await createTestClinic();
  patientId = (await createPatient(C.owner, patientInput())).id;
  await updateMedicalProfile(C.dentist, patientId, { allergies: "Lateks (sintetički primer)" });
});

describe("medical data is restricted by role", () => {
  it("dentist and assistant see medical history", async () => {
    expect((await getPatient(C.dentist, patientId)).medicalProfile?.allergies).toContain("Lateks");
    expect((await getPatient(C.assistant, patientId)).medicalProfile?.allergies).toContain("Lateks");
  });
  it("receptionist and accountant get demographics but no medical history", async () => {
    const r = await getPatient(C.receptionist, patientId);
    expect(r.patient.id).toBe(patientId);
    expect(r.medicalProfile).toBeNull();
    expect((await getPatient(C.accountant, patientId)).medicalProfile).toBeNull();
  });
  it("only roles with medical write can change it", async () => {
    await expectAppError(updateMedicalProfile(C.receptionist, patientId, { allergies: "x" }), "FORBIDDEN");
    await expectAppError(updateMedicalProfile(C.assistant, patientId, { allergies: "x" }), "FORBIDDEN");
  });
  it("patient lists never include medical fields or national ID", async () => {
    const list = await listPatients(C.receptionist, {});
    const keys = Object.keys(list.items[0]);
    expect(keys).not.toContain("nationalId");
    expect(keys).not.toContain("medicalProfile");
  });
});

describe("role boundaries", () => {
  it("accountant cannot write patients or see the calendar", async () => {
    await expectAppError(createPatient(C.accountant, patientInput()), "FORBIDDEN");
    await expectAppError(updatePatient(C.accountant, patientId, patientInput()), "FORBIDDEN");
    await expectAppError(listAppointments(C.accountant, { from: "2030-01-01", to: "2030-01-02" }), "FORBIDDEN");
  });
  it("assistant can book but cannot create patients", async () => {
    await expectAppError(createPatient(C.assistant, patientInput()), "FORBIDDEN");
    const r = await createAppointment(C.assistant, { patientId, providerId: C.providerId, date: "2030-05-06", startTime: "09:00", durationMin: 30 });
    expect(r.appointment.id).toBeTruthy();
  });
  it("only management roles reach settings, staff, roles and audit", async () => {
    for (const ctx of [C.dentist, C.receptionist, C.assistant, C.accountant]) {
      await expectAppError(getClinicSettings(ctx), "FORBIDDEN");
      await expectAppError(listStaff(ctx), "FORBIDDEN");
      await expectAppError(listRoles(ctx), "FORBIDDEN");
      await expectAppError(listAuditLog(ctx), "FORBIDDEN");
      await expectAppError(saveResource(ctx, null, { name: "X", kind: "chair", active: "on" }), "FORBIDDEN");
    }
  });
});

describe("role management and lock-out protection", () => {
  it("a custom role grants exactly its permissions, immediately", async () => {
    const role = await createRole(C.owner, { name: "Samo kalendar", permissions: ["appointments.read"] });
    const u = await createUser("Custom");
    const m = await prisma.membership.create({ data: { tenantId: C.tenantId, userId: u.id, status: "active" } });
    await prisma.membershipRole.create({ data: { tenantId: C.tenantId, membershipId: m.id, roleId: role.id } });
    const r = await resolveTenantContext(u.id, C.tenantId);
    expect(r.kind === "ok" && [...r.ctx.permissions]).toEqual(["appointments.read"]);

    await updateRole(C.owner, role.id, { name: "Samo kalendar", permissions: ["appointments.read", "patients.read"] });
    const r2 = await resolveTenantContext(u.id, C.tenantId);
    expect(r2.kind === "ok" && r2.ctx.permissions.has("patients.read")).toBe(true);
  });
  it("rejects unknown permission codes", async () => {
    await expectAppError(createRole(C.owner, { name: "Loša", permissions: ["superuser"] }), "VALIDATION");
  });
  it("the owner role cannot lose staff management; system roles cannot be deleted; assigned roles cannot be deleted", async () => {
    const roles = await listRoles(C.owner);
    const owner = roles.find((r) => r.key === "owner")!;
    await expectAppError(updateRole(C.owner, owner.id, { name: "Vlasnik", permissions: ["patients.read"] }), "VALIDATION");
    await expectAppError(deleteRole(C.owner, owner.id), "CONFLICT");
  });
  it("an admin cannot grant the owner role or edit the owner role", async () => {
    const roles = await listRoles(C.owner);
    const ownerRole = roles.find((r) => r.key === "owner")!;
    const adminRole = roles.find((r) => r.key === "admin")!;
    const u = await createUser("Admin");
    const m = await prisma.membership.create({ data: { tenantId: C.tenantId, userId: u.id, status: "active" } });
    await prisma.membershipRole.create({ data: { tenantId: C.tenantId, membershipId: m.id, roleId: adminRole.id } });
    const r = await resolveTenantContext(u.id, C.tenantId);
    if (r.kind !== "ok") throw new Error("ctx");
    const admin = r.ctx;
    await expectAppError(updateRole(admin, ownerRole.id, { name: "Vlasnik", permissions: ["staff.manage"] }), "FORBIDDEN");
    await expectAppError(updateStaff(admin, admin.membershipId, { fullName: "Admin", roleIds: [ownerRole.id] }), "FORBIDDEN");
    await expectAppError(setStaffStatus(admin, C.owner.membershipId, "disabled"), "FORBIDDEN");
  });
  it("the last owner cannot lose the owner role and nobody can disable themselves", async () => {
    const roles = await listRoles(C.owner);
    const dentistRole = roles.find((r) => r.key === "dentist")!;
    await expectAppError(updateStaff(C.owner, C.owner.membershipId, { fullName: "Vlasnik", roleIds: [dentistRole.id] }), "CONFLICT");
    await expectAppError(setStaffStatus(C.owner, C.owner.membershipId, "disabled"), "CONFLICT");
  });
});

describe("staff lifecycle", () => {
  const fakeIdp = (): IdentityAdmin & { calls: string[] } => {
    const calls: string[] = [];
    return { calls, async inviteUser(email) { calls.push(email); return { userId: crypto.randomUUID() }; } };
  };

  it("inviting a new person creates an invited membership and sends exactly one invitation", async () => {
    const idp = fakeIdp();
    const roles = await listRoles(C.owner);
    const email = `nova.${crypto.randomUUID().slice(0, 6)}@test.medora.local`;
    const r = await inviteStaff(C.owner, { email, fullName: "Nova Sestra", roleIds: [roles.find((x) => x.key === "assistant")!.id], isProvider: "on" }, idp, "http://x");
    expect(r.invitationSent).toBe(true);
    expect(idp.calls).toEqual([email]);
    expect(r.membership.status).toBe("invited");
    // Invited (not yet active) users have no access.
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect((await resolveTenantContext(user.id, C.tenantId)).kind).toBe("no_access");
    // Duplicate invite to the same clinic is rejected.
    await expectAppError(inviteStaff(C.owner, { email, fullName: "Nova", roleIds: [roles[0].id] }, idp, "http://x"), "CONFLICT");
  });

  it("someone who already works in another clinic gets access without a new invitation", async () => {
    const other = await createTestClinic("Druga");
    const existing = await prisma.user.findUniqueOrThrow({ where: { id: other.dentist.userId } });
    const idp = fakeIdp();
    const roles = await listRoles(C.owner);
    const r = await inviteStaff(C.owner, { email: existing.email, fullName: existing.fullName, roleIds: [roles.find((x) => x.key === "dentist")!.id] }, idp, "http://x");
    expect(r.invitationSent).toBe(false);
    expect(idp.calls).toHaveLength(0);
    // Now has two clinics → must choose.
    expect((await resolveTenantContext(existing.id, null)).kind).toBe("choose");
  });

  it("disabling a member revokes access immediately", async () => {
    await setStaffStatus(C.owner, C.receptionist.membershipId, "disabled");
    expect((await resolveTenantContext(C.receptionist.userId, C.tenantId)).kind).toBe("no_access");
    await setStaffStatus(C.owner, C.receptionist.membershipId, "active");
    expect((await resolveTenantContext(C.receptionist.userId, C.tenantId)).kind).toBe("ok");
  });

  it("platform admins get no implicit clinic access; suspended clinics lock everyone out", async () => {
    const admin = await createUser("Platform");
    await prisma.user.update({ where: { id: admin.id }, data: { isPlatformAdmin: true } });
    expect((await resolveTenantContext(admin.id, C.tenantId)).kind).toBe("no_access");

    const S = await createTestClinic("Suspendovana");
    await prisma.tenant.update({ where: { id: S.tenantId }, data: { status: "suspended" } });
    expect((await resolveTenantContext(S.owner.userId, S.tenantId)).kind).toBe("no_access");
  });

  it("a preferred tenant cookie pointing at a foreign clinic is ignored", async () => {
    const r = await resolveTenantContext(C.dentist.userId, crypto.randomUUID());
    expect(r.kind === "ok" && r.ctx.tenantId).toBe(C.tenantId);
  });

  it("marking an invited member without a calendar entry as a doctor creates one", async () => {
    const roles = await listRoles(C.owner);
    const email = `bez.doktora.${crypto.randomUUID().slice(0, 6)}@test.medora.local`;
    const idp = fakeIdp();
    const { membership } = await inviteStaff(C.owner, { email, fullName: "Office Nalog", roleIds: [roles.find((x) => x.key === "dentist")!.id] }, idp, "http://x");

    await updateStaff(C.owner, membership.id, { fullName: "Office Nalog", title: "", roleIds: [roles.find((x) => x.key === "dentist")!.id], isProvider: "on" });

    const provider = await prisma.provider.findFirst({ where: { membershipId: membership.id } });
    expect(provider?.active).toBe(true);
  });
});
