import { beforeAll, describe, expect, it } from "vitest";
import { createPatient, getPatient, listPatients, recordConsent, searchPatients, setPatientArchived, updatePatient } from "@/server/services/patients";
import { createAppointment, changeAppointmentStatus } from "@/server/services/scheduling/appointments";
import { createTestClinic, expectAppError, patientInput, type TestClinic } from "../helpers";

let C: TestClinic;
beforeAll(async () => {
  C = await createTestClinic();
});

describe("patient CRUD", () => {
  it("assigns sequential chart numbers per clinic, even under concurrency", async () => {
    const created = await Promise.all(Array.from({ length: 8 }, (_, i) => createPatient(C.receptionist, patientInput({ firstName: `Paralelni${i}` }))));
    const numbers = created.map((p) => p.patientNumber).sort((a, b) => a - b);
    expect(new Set(numbers).size).toBe(8);
    expect(numbers[7] - numbers[0]).toBe(7);
    const other = await createTestClinic();
    expect((await createPatient(other.owner, patientInput())).patientNumber).toBe(1);
  });

  it("validates input on the server and rejects JMBG/birth-date mismatch and duplicates", async () => {
    const e = await expectAppError(createPatient(C.owner, { firstName: "", lastName: "X", email: "bad" }), "VALIDATION");
    expect(e.fieldErrors).toMatchObject({ firstName: expect.any(String), email: expect.any(String) });
    await expectAppError(createPatient(C.owner, patientInput({ nationalId: "1005980710004", dateOfBirth: "1981-01-01" })), "VALIDATION");
    await createPatient(C.owner, patientInput({ nationalId: "1005980710004", dateOfBirth: "1980-05-10" }));
    const dup = await expectAppError(createPatient(C.owner, patientInput({ nationalId: "1005980710004", dateOfBirth: "1980-05-10" })), "VALIDATION");
    expect(dup.fieldErrors?.nationalId).toContain("već postoji");
  });

  it("finds patients by folded name, phone in any format and chart number", async () => {
    const p = await createPatient(C.owner, patientInput({ firstName: "Đurđa", lastName: "Šćekić", phone: "+381 63 777 8899" }));
    expect((await searchPatients(C.owner, "djurdja scek")).map((x) => x.id)).toContain(p.id);
    expect((await searchPatients(C.owner, "Ђурђа")).map((x) => x.id)).toContain(p.id);
    expect((await searchPatients(C.owner, "063 777")).map((x) => x.id)).toContain(p.id);
    expect((await listPatients(C.owner, { q: String(p.patientNumber) })).items.map((x) => x.id)).toContain(p.id);
  });

  it("updates keep search fields in sync", async () => {
    const p = await createPatient(C.owner, patientInput({ firstName: "Stari" }));
    await updatePatient(C.owner, p.id, patientInput({ firstName: "Novi", phone: "011 222 333" }));
    expect((await searchPatients(C.owner, "novi petrov")).map((x) => x.id)).toContain(p.id);
    expect((await searchPatients(C.owner, "Stari petrov")).map((x) => x.id)).not.toContain(p.id);
    expect((await searchPatients(C.owner, "011222")).map((x) => x.id)).toContain(p.id);
  });
});

describe("archiving", () => {
  it("blocks archiving while future appointments exist, hides archived patients, and allows restore", async () => {
    const p = await createPatient(C.owner, patientInput({ firstName: "Arhiva" }));
    const { appointment } = await createAppointment(C.owner, { patientId: p.id, providerId: C.providerId, date: "2031-01-06", startTime: "09:00", durationMin: 30 });
    await expectAppError(setPatientArchived(C.owner, p.id, true), "CONFLICT");
    await changeAppointmentStatus(C.owner, appointment.id, { status: "cancelled" });
    await setPatientArchived(C.owner, p.id, true);
    expect((await listPatients(C.owner, { q: "Arhiva" })).items).toHaveLength(0);
    expect((await listPatients(C.owner, { q: "Arhiva", archived: "1" })).items).toHaveLength(1);
    expect(await searchPatients(C.owner, "Arhiva")).toHaveLength(0);
    await expectAppError(
      createAppointment(C.owner, { patientId: p.id, providerId: C.providerId, date: "2031-01-07", startTime: "09:00", durationMin: 30 }),
      "VALIDATION",
    );
    await setPatientArchived(C.owner, p.id, false);
    expect((await listPatients(C.owner, { q: "Arhiva" })).items).toHaveLength(1);
  });
});

describe("consents", () => {
  it("records consent at creation and keeps full grant/withdraw history", async () => {
    const p = await createPatient(C.receptionist, patientInput({ consentRemindersSms: "on" }));
    let r = await getPatient(C.receptionist, p.id);
    expect(r.consents.reminders_sms?.granted).toBe(true);
    expect(r.consents.reminders_email).toBeUndefined();
    await new Promise((res) => setTimeout(res, 5));
    await recordConsent(C.receptionist, p.id, { type: "reminders_sms", granted: "false" });
    r = await getPatient(C.receptionist, p.id);
    expect(r.consents.reminders_sms?.granted).toBe(false);
    expect(r.consentHistory).toHaveLength(2);
  });
});
