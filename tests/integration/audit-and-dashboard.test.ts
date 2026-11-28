import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { createPatient, getPatient, updateMedicalProfile, updatePatient } from "@/server/services/patients";
import { changeAppointmentStatus, createAppointment } from "@/server/services/scheduling/appointments";
import { getDashboard } from "@/server/services/dashboard";
import { listAuditLog } from "@/server/services/audit-log";
import { todayIn } from "@/lib/dates";
import { createTestClinic, patientInput, type TestClinic } from "../helpers";

let C: TestClinic;
beforeAll(async () => {
  C = await createTestClinic();
});

describe("audit log", () => {
  it("records who did what, with changed field names but never the health data itself", async () => {
    const p = await createPatient(C.receptionist, patientInput({ firstName: "Revizija" }));
    await updatePatient(C.receptionist, p.id, patientInput({ firstName: "Revizija", phone: "065 000 1111" }));
    await updateMedicalProfile(C.dentist, p.id, { allergies: "Penicilin-TAJNA" });
    await getPatient(C.dentist, p.id);
    await getPatient(C.receptionist, p.id);

    const rows = await prisma.auditLog.findMany({ where: { tenantId: C.tenantId, entityId: p.id }, orderBy: { createdAt: "asc" } });
    expect(rows.map((r) => r.action)).toEqual([
      "patient.created", "patient.updated", "patient.medical_updated", "patient.medical_viewed", "patient.viewed",
    ]);
    expect(rows[1].metadata).toEqual({ fields: ["phone"] });
    expect(rows[2].metadata).toEqual({ fields: ["allergies"] });
    expect(rows[2].actorUserId).toBe(C.dentist.userId);
    const serialized = JSON.stringify(rows);
    expect(serialized).not.toContain("Penicilin-TAJNA");
    expect(serialized).not.toContain("065 000 1111");
  });

  it("is append-only at the database level", async () => {
    const row = await prisma.auditLog.findFirstOrThrow({ where: { tenantId: C.tenantId } });
    await expect(prisma.auditLog.update({ where: { id: row.id }, data: { action: "tampered" } })).rejects.toThrow(/append-only/);
    await expect(prisma.auditLog.delete({ where: { id: row.id } })).rejects.toThrow(/append-only/);
  });

  it("no-op updates do not create noise", async () => {
    const p = await createPatient(C.owner, patientInput({ firstName: "Isti" }));
    await updatePatient(C.owner, p.id, patientInput({ firstName: "Isti" }));
    expect(await prisma.auditLog.count({ where: { entityId: p.id, action: "patient.updated" } })).toBe(0);
  });

  it("the audit viewer shows actor names", async () => {
    const log = await listAuditLog(C.owner);
    expect(log.items.length).toBeGreaterThan(0);
    expect(log.items.some((r) => r.actorName === "Vlasnik Test")).toBe(true);
  });
});

describe("dashboard metrics", () => {
  it("counts today's active appointments, excluding cancelled and no-show", async () => {
    const D = await createTestClinic();
    const today = todayIn("Europe/Belgrade");
    const pid = (await createPatient(D.owner, patientInput())).id;
    const mk = (time: string, providerId = D.providerId) =>
      createAppointment(D.owner, { patientId: pid, providerId, date: today, startTime: time, durationMin: 30 });
    await mk("00:00");
    await mk("00:30");
    const { appointment: c } = await mk("01:00");
    await changeAppointmentStatus(D.owner, c.id, { status: "cancelled" });

    const dash = await getDashboard(D.owner);
    const metric = (k: string) => dash.metrics.find((m) => m.key === k);
    expect(metric("today")?.value).toBe(2);
    expect(metric("cancel30")?.value).toBe(1);
    expect(metric("newPatients")?.value).toBe(1);
    expect(dash.todayAppointments).toHaveLength(3);
    expect(dash.metrics.every((m) => m.definition.length > 10 && m.period.length > 0)).toBe(true);
  });

  it("shows only the metrics a role may see", async () => {
    const dash = await getDashboard(C.accountant);
    expect(dash.metrics.map((m) => m.key)).toEqual(["newPatients", "activePatients", "followUps"]);
    expect(dash.todayAppointments).toEqual([]);
  });
});
