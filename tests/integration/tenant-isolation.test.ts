import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb, TenantScopeViolation } from "@/server/db/tenant-db";
import { createPatient, getPatient, listPatients, searchPatients, updatePatient, updateMedicalProfile, setPatientArchived } from "@/server/services/patients";
import { createAppointment, getAppointment, listAppointments } from "@/server/services/scheduling/appointments";
import { listStaff } from "@/server/services/staff";
import { listAuditLog } from "@/server/services/audit-log";
import { createTestClinic, expectAppError, patientInput, type TestClinic } from "../helpers";

let A: TestClinic;
let B: TestClinic;
let patientA: { id: string };
let appointmentA: { id: string };

beforeAll(async () => {
  A = await createTestClinic("Klinika A");
  B = await createTestClinic("Klinika B");
  patientA = await createPatient(A.owner, patientInput({ firstName: "Tajna", lastName: "Pacijentkinja", phone: "069 999 1111" }));
  appointmentA = (await createAppointment(A.owner, {
    patientId: patientA.id, providerId: A.providerId, date: "2030-03-04", startTime: "10:00", durationMin: 30,
  })).appointment;
});

describe("cross-tenant reads are impossible", () => {
  it("clinic B cannot open, list or search clinic A's patient", async () => {
    await expectAppError(getPatient(B.owner, patientA.id), "NOT_FOUND");
    const list = await listPatients(B.owner, { q: "Tajna" });
    expect(list.items).toHaveLength(0);
    expect(await searchPatients(B.owner, "Pacijentkinja")).toHaveLength(0);
    expect(await searchPatients(B.owner, "0699991111")).toHaveLength(0);
  });

  it("clinic B cannot see clinic A's appointments, staff or audit log", async () => {
    await expectAppError(getAppointment(B.owner, appointmentA.id), "NOT_FOUND");
    const appts = await listAppointments(B.owner, { from: "2030-03-04", to: "2030-03-04" });
    expect(appts).toHaveLength(0);
    const staff = await listStaff(B.owner);
    expect(staff.every((m) => m.tenantId === B.tenantId)).toBe(true);
    const log = await listAuditLog(B.owner);
    expect(log.items.every((r) => r.tenantId === B.tenantId)).toBe(true);
    expect(log.items.some((r) => r.entityId === patientA.id)).toBe(false);
  });
});

describe("cross-tenant writes are impossible", () => {
  it("clinic B cannot update, archive or edit medical history of clinic A's patient", async () => {
    await expectAppError(updatePatient(B.owner, patientA.id, patientInput({ firstName: "Hacked" })), "NOT_FOUND");
    await expectAppError(setPatientArchived(B.owner, patientA.id, true), "NOT_FOUND");
    await expectAppError(updateMedicalProfile(B.owner, patientA.id, { allergies: "x" }), "NOT_FOUND");
    const still = await prisma.patient.findUniqueOrThrow({ where: { id: patientA.id } });
    expect(still.firstName).toBe("Tajna");
    expect(still.archivedAt).toBeNull();
  });

  it("clinic B cannot book clinic A's patient or use clinic A's doctor/chair", async () => {
    const e1 = await expectAppError(
      createAppointment(B.owner, { patientId: patientA.id, providerId: B.providerId, date: "2030-03-05", startTime: "10:00", durationMin: 30 }),
      "VALIDATION",
    );
    expect(e1.fieldErrors?.patientId).toBeDefined();
    const ownPatient = await createPatient(B.owner, patientInput());
    const e2 = await expectAppError(
      createAppointment(B.owner, { patientId: ownPatient.id, providerId: A.providerId, resourceId: A.chairId, date: "2030-03-05", startTime: "10:00", durationMin: 30 }),
      "VALIDATION",
    );
    expect(e2.fieldErrors?.providerId).toBeDefined();
    expect(e2.fieldErrors?.resourceId).toBeDefined();
  });
});

describe("tenant-scoped client (defense in depth)", () => {
  it("throws when code passes another tenant's id explicitly", async () => {
    const db = tenantDb(B.tenantId);
    await expect(db.patient.findMany({ where: { tenantId: A.tenantId } })).rejects.toBeInstanceOf(TenantScopeViolation);
    await expect(
      db.patient.create({ data: { tenantId: A.tenantId, patientNumber: 999, firstName: "x", lastName: "y", searchName: "x y" } }),
    ).rejects.toBeInstanceOf(TenantScopeViolation);
  });

  it("silently scopes lookups by id to the current tenant", async () => {
    expect(await tenantDb(B.tenantId).patient.findUnique({ where: { id: patientA.id } })).toBeNull();
    const res = await tenantDb(B.tenantId).patient.updateMany({ where: { id: patientA.id }, data: { firstName: "x" } });
    expect(res.count).toBe(0);
  });

  it("the database itself rejects a cross-tenant link (composite foreign key)", async () => {
    // Bypass all application code: insert an appointment in tenant B pointing at tenant A's patient.
    await expect(
      prisma.appointment.create({
        data: {
          tenantId: B.tenantId, patientId: patientA.id, providerId: B.providerId, locationId: B.locationId,
          startsAt: new Date("2030-04-01T08:00:00Z"), endsAt: new Date("2030-04-01T08:30:00Z"),
        },
      }),
    ).rejects.toThrow();
  });
});
