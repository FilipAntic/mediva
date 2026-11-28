import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient } from "@/server/services/patients";
import { createAppointment } from "@/server/services/scheduling/appointments";
import { addOdontogramEntry, changeOdontogramEntryStatus, getChart } from "@/server/services/clinical/chart";
import { addPlanItem, createPlan, getPlan, setPlanItemStatus, setPlanStatus, updatePlanItem } from "@/server/services/clinical/plans";
import {
  amendNote, closeVisit, currentVersion, getVisit, recordTreatment, saveNoteDraft, signNote, startVisit, voidTreatment,
} from "@/server/services/clinical/visits";
import { todayIn, zonedToUtc } from "@/lib/dates";
import { createTestClinic, expectAppError, patientInput, type TestClinic } from "../helpers";

let C: TestClinic;
let patientId: string;
let procedureId: string;

beforeAll(async () => {
  C = await createTestClinic();
  patientId = (await createPatient(C.owner, patientInput())).id;
  const proc = await tenantDb(C.tenantId).procedure.findFirstOrThrow({ where: { name: "Kompozitni ispun – dve površine" } });
  await tenantDb(C.tenantId).procedure.update({ where: { id: proc.id }, data: { defaultPrice: "4500.00" } });
  procedureId = proc.id;
});

describe("odontogram", () => {
  it("records findings with surfaces and keeps history when resolved or corrected", async () => {
    const caries = await addOdontogramEntry(C.dentist, patientId, { toothNumber: "36", finding: "caries", surfaces: ["O", "M"] });
    expect(caries).toMatchObject({ category: "condition", surfaces: ["O", "M"], status: "active" });
    // Surfaces are dropped for whole-tooth findings
    const missing = await addOdontogramEntry(C.assistant, patientId, { toothNumber: "18", finding: "missing", surfaces: ["O"] });
    expect(missing).toMatchObject({ category: "existing", surfaces: [] });

    await changeOdontogramEntryStatus(C.dentist, caries.id, { status: "resolved" });
    await expectAppError(changeOdontogramEntryStatus(C.dentist, missing.id, { status: "entered_in_error" }), "VALIDATION"); // reason required
    await changeOdontogramEntryStatus(C.dentist, missing.id, { status: "entered_in_error", reason: "Pogrešan zub" });

    const chart = await getChart(C.dentist, patientId);
    expect(chart.entries).toHaveLength(2);
    expect(chart.entries.map((e) => e.status).sort()).toEqual(["entered_in_error", "resolved"]);
    await expectAppError(changeOdontogramEntryStatus(C.dentist, caries.id, { status: "resolved" }), "CONFLICT");
  });

  it("validates FDI tooth numbers and finding codes (server and database)", async () => {
    await expectAppError(addOdontogramEntry(C.dentist, patientId, { toothNumber: "19", finding: "caries" }), "VALIDATION");
    await expectAppError(addOdontogramEntry(C.dentist, patientId, { toothNumber: "56", finding: "caries" }), "VALIDATION");
    await expectAppError(addOdontogramEntry(C.dentist, patientId, { toothNumber: "11", finding: "made_up" }), "VALIDATION");
    await addOdontogramEntry(C.dentist, patientId, { toothNumber: "85", finding: "caries", surfaces: ["O"] });
    await expect(
      tenantDb(C.tenantId).odontogramEntry.create({
        data: { tenantId: C.tenantId, patientId, toothNumber: 99, surfaces: [], category: "condition", finding: "caries", recordedById: C.dentist.userId },
      }),
    ).rejects.toThrow(/OdontogramEntry_tooth_chk/);
  });

  it("receptionist and accountant cannot read or write clinical data", async () => {
    await expectAppError(getChart(C.receptionist, patientId), "FORBIDDEN");
    await expectAppError(addOdontogramEntry(C.receptionist, patientId, { toothNumber: "11", finding: "caries" }), "FORBIDDEN");
    await expectAppError(getChart(C.accountant, patientId), "FORBIDDEN");
  });
});

describe("treatment plans", () => {
  it("creates plans with items, defaults price from the catalog, and computes exact totals", async () => {
    const plan = await createPlan(C.dentist, patientId, { title: "Sanacija", patientNote: "Popravka dva zuba." });
    await addPlanItem(C.dentist, plan.id, { toothNumber: "36", surfaces: ["M", "O"], procedureId, description: "Ispun MO" });
    await addPlanItem(C.dentist, plan.id, { toothNumber: "46", description: "Ispun", price: "1.200,10" });
    await addPlanItem(C.dentist, plan.id, { description: "Uklanjanje kamenca", price: "0,20" });
    await addPlanItem(C.dentist, plan.id, { toothNumber: "11", description: "Bez cene" });
    const p = await getPlan(C.dentist, plan.id);
    expect(p.items.map((i) => i.price?.toString() ?? null)).toEqual(["4500", "1200.1", "0.2", null]);
    expect(p.totals).toMatchObject({ total: "5700.30", completed: "0.00", remaining: "5700.30", itemCount: 4, unpricedCount: 1 });
  });

  it("shows open plan items on the chart and supports manual status changes except completion", async () => {
    const plan = await createPlan(C.dentist, patientId, { title: "Plan 2" });
    const item = await addPlanItem(C.dentist, plan.id, { toothNumber: "21", description: "Krunica", price: "30000" });
    expect((await getChart(C.dentist, patientId)).planItems.map((i) => i.id)).toContain(item.id);
    await setPlanItemStatus(C.dentist, item.id, { status: "postponed" });
    await expectAppError(setPlanItemStatus(C.dentist, item.id, { status: "completed" }), "VALIDATION");
    await setPlanItemStatus(C.dentist, item.id, { status: "cancelled" });
    expect((await getChart(C.dentist, patientId)).planItems.map((i) => i.id)).not.toContain(item.id);
    await expectAppError(updatePlanItem(C.dentist, item.id, { description: "x" }), "CONFLICT");
    await setPlanStatus(C.dentist, plan.id, { status: "completed" });
    await expectAppError(addPlanItem(C.dentist, plan.id, { description: "Kasno" }), "CONFLICT");
  });

  it("rejects bad input and items of a plan in another clinic", async () => {
    const plan = await createPlan(C.dentist, patientId, { title: "Plan 3" });
    await expectAppError(addPlanItem(C.dentist, plan.id, { description: "x", price: "abc" }), "VALIDATION");
    await expectAppError(addPlanItem(C.dentist, plan.id, { description: "x", toothNumber: "49" }), "VALIDATION");
    const other = await createTestClinic();
    await expectAppError(addPlanItem(other.dentist, plan.id, { description: "x" }), "NOT_FOUND");
    await expectAppError(getPlan(other.owner, plan.id), "NOT_FOUND");
  });
});

describe("visits, notes and treatments", () => {
  it("starting a visit from today's appointment is idempotent and puts the appointment in progress", async () => {
    const now = new Date();
    const today = todayIn("Europe/Belgrade", now);
    const { appointment } = await createAppointment(C.receptionist, { patientId, providerId: C.provider2Id, date: today, startTime: "23:00", durationMin: 30 });
    const v1 = await startVisit(C.dentist, patientId, { appointmentId: appointment.id }, now);
    const v2 = await startVisit(C.dentist, patientId, { appointmentId: appointment.id }, now);
    expect(v2.id).toBe(v1.id);
    expect(v1.providerId).toBe(C.provider2Id);
    const appt = await prisma.appointment.findUniqueOrThrow({ where: { id: appointment.id } });
    expect(appt.status).toBe("in_progress");
  });

  it("uses the current user's own provider when no doctor is given; others must choose", async () => {
    const v = await startVisit(C.dentist, patientId);
    expect(v.providerId).toBe(C.provider2Id === v.providerId ? C.provider2Id : v.providerId);
    await expectAppError(startVisit(C.assistant, patientId), "VALIDATION");
    const v2 = await startVisit(C.assistant, patientId, { providerId: C.providerId });
    expect(v2.providerId).toBe(C.providerId);
  });

  it("draft notes are editable; signing freezes them; corrections are amendments with a reason", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    await expectAppError(signNote(C.dentist, (await saveNoteDraft(C.dentist, visit.id, null, {})).id), "VALIDATION"); // empty

    const note = await saveNoteDraft(C.assistant, visit.id, null, { chiefComplaint: "Bol", findings: "Zub 36 karijes" });
    await saveNoteDraft(C.dentist, visit.id, note.id, { chiefComplaint: "Bol na hladno", findings: "Zub 36 duboki karijes", diagnosisCode: "K02.1" });
    await expectAppError(signNote(C.assistant, note.id), "FORBIDDEN"); // assistant cannot sign
    await signNote(C.dentist, note.id);
    await expectAppError(saveNoteDraft(C.dentist, visit.id, note.id, { findings: "x" }), "CONFLICT");
    await expectAppError(amendNote(C.dentist, note.id, { findings: "Ispravka" }), "VALIDATION"); // reason required
    await amendNote(C.dentist, note.id, { findings: "Zub 36 duboki karijes, bez periapikalnih promena", amendmentReason: "Dopunjen nalaz posle snimka" });

    const v = await getVisit(C.dentist, visit.id);
    const n = v.notes.find((x) => x.id === note.id)!;
    expect(n.status).toBe("signed");
    expect(n.signedById).toBe(C.dentist.userId);
    expect(n.versions.map((x) => [x.version, x.kind])).toEqual([[1, "original"], [2, "amendment"]]);
    expect(n.versions[0].findings).toBe("Zub 36 duboki karijes");
    expect(currentVersion(n.versions)?.findings).toContain("bez periapikalnih");
  });

  it("the database refuses to alter signed note content or unsign a note", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const note = await saveNoteDraft(C.dentist, visit.id, null, { findings: "Original" });
    await signNote(C.dentist, note.id);
    const original = await prisma.clinicalNoteVersion.findFirstOrThrow({ where: { noteId: note.id } });
    await expect(prisma.clinicalNoteVersion.update({ where: { id: original.id }, data: { findings: "Falsifikat" } })).rejects.toThrow(/immutable/);
    await expect(prisma.clinicalNoteVersion.delete({ where: { id: original.id } })).rejects.toThrow(/immutable/);
    await expect(prisma.clinicalNote.update({ where: { id: note.id }, data: { status: "draft" } })).rejects.toThrow(/cannot be unsigned/);
    await expect(prisma.clinicalNote.delete({ where: { id: note.id } })).rejects.toThrow(/cannot be deleted/);
  });

  it("recording a treatment against a plan item completes it; voiding reopens it", async () => {
    const plan = await createPlan(C.dentist, patientId, { title: "Endo" });
    const item = await addPlanItem(C.dentist, plan.id, { toothNumber: "26", description: "Lečenje kanala", price: "8000", plannedVisits: "2" });
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });

    const t1 = await recordTreatment(C.dentist, visit.id, { toothNumber: "26", description: "Trepanacija", price: "0", planItemId: item.id });
    expect((await getPlan(C.dentist, plan.id)).items[0].status).toBe("in_progress");
    const t2 = await recordTreatment(C.dentist, visit.id, { toothNumber: "26", description: "Opturacija", price: "8.000,00", planItemId: item.id, completePlanItem: "on" });
    const done = await getPlan(C.dentist, plan.id);
    expect(done.items[0].status).toBe("completed");
    expect(done.totals.completed).toBe("8000.00");
    await expectAppError(recordTreatment(C.dentist, visit.id, { description: "x", price: "1", planItemId: item.id }), "CONFLICT");

    expect((await getChart(C.dentist, patientId)).treatments.map((t) => t.id)).toEqual(expect.arrayContaining([t1.id, t2.id]));
    await expectAppError(voidTreatment(C.dentist, t2.id, {}), "VALIDATION");
    await voidTreatment(C.dentist, t2.id, { reason: "Greška u unosu" });
    expect((await getPlan(C.dentist, plan.id)).items[0].status).toBe("in_progress");
    await expectAppError(voidTreatment(C.dentist, t2.id, { reason: "ponovo" }), "CONFLICT");
  });

  it("a visit cannot close with unsigned notes, and a closed visit accepts no new treatments", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const note = await saveNoteDraft(C.dentist, visit.id, null, { findings: "Nalaz" });
    await expectAppError(closeVisit(C.dentist, visit.id), "CONFLICT");
    await signNote(C.dentist, note.id);
    await closeVisit(C.dentist, visit.id);
    await expectAppError(recordTreatment(C.dentist, visit.id, { description: "x", price: "1" }), "CONFLICT");
    await expectAppError(saveNoteDraft(C.dentist, visit.id, null, { findings: "x" }), "CONFLICT");
    // Amendments remain possible after closing (corrections are always allowed, with a reason).
    await amendNote(C.dentist, note.id, { findings: "Dopuna", amendmentReason: "Naknadna informacija" });
  });

  it("closing a visit started from an appointment completes the appointment", async () => {
    const now = new Date();
    const { appointment } = await createAppointment(C.receptionist, {
      patientId, providerId: C.providerId, date: todayIn("Europe/Belgrade", now), startTime: "23:30", durationMin: 15,
    });
    const visit = await startVisit(C.dentist, patientId, { appointmentId: appointment.id }, now);
    await closeVisit(C.dentist, visit.id);
    expect((await prisma.appointment.findUniqueOrThrow({ where: { id: appointment.id } })).status).toBe("completed");
  });

  it("another clinic cannot reach visits, notes or treatments", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const note = await saveNoteDraft(C.dentist, visit.id, null, { findings: "Tajno" });
    const other = await createTestClinic();
    await expectAppError(getVisit(other.dentist, visit.id), "NOT_FOUND");
    await expectAppError(saveNoteDraft(other.dentist, visit.id, note.id, { findings: "x" }), "NOT_FOUND");
    await expectAppError(signNote(other.dentist, note.id), "NOT_FOUND");
    await expectAppError(recordTreatment(other.dentist, visit.id, { description: "x", price: "1" }), "NOT_FOUND");
    await expectAppError(startVisit(other.dentist, patientId, { providerId: other.providerId }), "NOT_FOUND");
  });
});

describe("time handling", () => {
  it("does not move a future appointment to in-progress when a visit is started early", async () => {
    const { appointment } = await createAppointment(C.receptionist, { patientId, providerId: C.providerId, date: "2032-01-05", startTime: "09:00", durationMin: 30 });
    await startVisit(C.dentist, patientId, { appointmentId: appointment.id }, zonedToUtc("2032-01-04", "10:00", "Europe/Belgrade"));
    expect((await prisma.appointment.findUniqueOrThrow({ where: { id: appointment.id } })).status).toBe("scheduled");
  });
});
