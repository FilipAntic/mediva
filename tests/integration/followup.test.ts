import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient } from "@/server/services/patients";
import { createAppointment } from "@/server/services/scheduling/appointments";
import { addPlanItem, createPlan } from "@/server/services/clinical/plans";
import { closeVisit, recordTreatment, saveNoteDraft, signNote, startVisit } from "@/server/services/clinical/visits";
import { recordPayment } from "@/server/services/finance";
import { generateFollowUps } from "@/server/services/followup/engine";
import {
  addContact, assignTask, closeTask, countOpenTasks, createManualTask, getTask, listNotifications, listTasks, reopenTask,
} from "@/server/services/followup/tasks";
import { addDays, todayIn, zonedToUtc } from "@/lib/dates";
import { buildMessageDraft } from "@/lib/followup-messages";
import { createTestClinic, expectAppError, patientInput, type TestClinic } from "../helpers";

const TZ = "Europe/Belgrade";
const DAY = 86_400_000;
let C: TestClinic;

beforeAll(async () => {
  C = await createTestClinic();
});

/** Insert an appointment directly with a given status/time (bypasses booking rules for test setup). */
async function pastAppointment(clinic: TestClinic, patientId: string, daysAgo: number, status: "no_show" | "cancelled" | "completed", hour = "09:00") {
  const date = addDays(todayIn(TZ), -daysAgo);
  const startsAt = zonedToUtc(date, hour, TZ);
  return tenantDb(clinic.tenantId).appointment.create({
    data: { tenantId: clinic.tenantId, patientId, providerId: clinic.providerId, locationId: clinic.locationId, startsAt, endsAt: new Date(+startsAt + 30 * 60_000), status, statusChangedAt: startsAt },
  });
}
const tasksFor = (clinic: TestClinic, patientId: string) => tenantDb(clinic.tenantId).followUpTask.findMany({ where: { patientId } });

describe("follow-up rules", () => {
  it("creates a high-priority task for a no-show, is idempotent, and closes itself when the patient books", async () => {
    const p = (await createPatient(C.owner, patientInput({ firstName: "Propustio" }))).id;
    const a = await pastAppointment(C, p, 2, "no_show");
    const r1 = await generateFollowUps(C.tenantId);
    expect(r1.created).toBeGreaterThanOrEqual(1);
    let [t] = await tasksFor(C, p);
    expect(t).toMatchObject({ kind: "missed_appointment", priority: "high", status: "pending", sourceKey: `appt:${a.id}` });
    expect(t.reason).not.toMatch(/karijes|zub|terapij/i); // non-clinical

    expect((await generateFollowUps(C.tenantId)).created).toBe(0); // idempotent
    await createAppointment(C.receptionist, { patientId: p, providerId: C.providerId, date: addDays(todayIn(TZ), 10), startTime: "10:00", durationMin: 30 });
    await generateFollowUps(C.tenantId);
    [t] = await tasksFor(C, p);
    expect(t).toMatchObject({ status: "rescheduled", autoResolved: true });
    // Never resurrected while the source stays the same
    await generateFollowUps(C.tenantId);
    expect(await tasksFor(C, p)).toHaveLength(1);
  });

  it("handles cancellations and ignores old ones outside the 30-day window", async () => {
    const p = (await createPatient(C.owner, patientInput({ firstName: "Otkazao" }))).id;
    await pastAppointment(C, p, 3, "cancelled");
    await pastAppointment(C, p, 60, "cancelled", "11:00");
    await generateFollowUps(C.tenantId);
    const tasks = await tasksFor(C, p);
    expect(tasks.map((t) => t.kind)).toEqual(["cancelled_appointment"]);
    expect(tasks[0].priority).toBe("normal");
  });

  it("does not chase a no-show if the patient came back afterwards", async () => {
    const p = (await createPatient(C.owner, patientInput({ firstName: "Vratio" }))).id;
    await pastAppointment(C, p, 5, "no_show");
    await pastAppointment(C, p, 1, "completed", "12:00");
    await generateFollowUps(C.tenantId);
    expect((await tasksFor(C, p)).filter((t) => t.kind === "missed_appointment")).toHaveLength(0);
  });

  it("uses the dentist's follow-up date from the current signed note version, within the lead window", async () => {
    const soon = (await createPatient(C.owner, patientInput({ firstName: "Kontrola" }))).id;
    const later = (await createPatient(C.owner, patientInput({ firstName: "Kasnije" }))).id;
    for (const [pid, days] of [[soon, 3], [later, 40]] as const) {
      const v = await startVisit(C.dentist, pid, { providerId: C.providerId });
      const n = await saveNoteDraft(C.dentist, v.id, null, { findings: "Nalaz", followUpDate: addDays(todayIn(TZ), days) });
      await signNote(C.dentist, n.id);
      await closeVisit(C.dentist, v.id);
    }
    await generateFollowUps(C.tenantId);
    const [t] = await tasksFor(C, soon);
    expect(t).toMatchObject({ kind: "follow_up_due", priority: "normal" });
    expect(t.dueDate.toISOString().slice(0, 10)).toBe(addDays(todayIn(TZ), 3));
    expect(await tasksFor(C, later)).toHaveLength(0); // not yet within 7 days
  });

  it("recall applies after the interval — but the dentist's date takes priority", async () => {
    const generic = (await createPatient(C.owner, patientInput({ firstName: "Recall" }))).id;
    const dentistSet = (await createPatient(C.owner, patientInput({ firstName: "DoktorOdredio" }))).id;
    await pastAppointment(C, generic, 220, "completed");
    const v = await startVisit(C.dentist, dentistSet, { providerId: C.providerId }, new Date(Date.now() - 220 * DAY));
    const n = await saveNoteDraft(C.dentist, v.id, null, { findings: "Stabilno", followUpDate: addDays(todayIn(TZ), 200) });
    await signNote(C.dentist, n.id);
    await closeVisit(C.dentist, v.id);
    await generateFollowUps(C.tenantId);
    const [r] = await tasksFor(C, generic);
    expect(r).toMatchObject({ kind: "recall_due", priority: "low" });
    expect(await tasksFor(C, dentistSet)).toHaveLength(0);
  });

  it("flags idle incomplete plans and closes the task when the plan is finished", async () => {
    const p = (await createPatient(C.owner, patientInput({ firstName: "Plan" }))).id;
    const plan = await createPlan(C.dentist, p, { title: "Plan" });
    const item = await addPlanItem(C.dentist, plan.id, { toothNumber: "16", description: "Ispun", price: "4000", priority: "high" });
    await generateFollowUps(C.tenantId);
    expect(await tasksFor(C, p)).toHaveLength(0); // not idle yet
    const in20 = new Date(Date.now() + 20 * DAY);
    await generateFollowUps(C.tenantId, in20);
    const [t] = await tasksFor(C, p);
    expect(t).toMatchObject({ kind: "incomplete_plan", priority: "high" });
    expect(t.reason).not.toContain("Ispun"); // no clinical detail in the reason
    await tenantDb(C.tenantId).treatmentPlanItem.update({ where: { id: item.id }, data: { status: "cancelled" } });
    await generateFollowUps(C.tenantId, in20);
    expect((await tasksFor(C, p))[0]).toMatchObject({ status: "completed", autoResolved: true });
  });

  it("creates balance tasks after a grace period and closes them when paid", async () => {
    const p = (await createPatient(C.owner, patientInput({ firstName: "Dug" }))).id;
    const v = await startVisit(C.dentist, p, { providerId: C.providerId }, new Date(Date.now() - 20 * DAY));
    await recordTreatment(C.dentist, v.id, { description: "Usluga", price: "3000" }, new Date(Date.now() - 20 * DAY));
    await recordPayment(C.receptionist, p, { amount: "1000", method: "cash", paidAt: addDays(todayIn(TZ), -19) });
    await generateFollowUps(C.tenantId);
    const [t] = (await tasksFor(C, p)).filter((x) => x.kind === "unpaid_balance");
    expect(t.reason).toContain("2.000,00");
    await recordPayment(C.receptionist, p, { amount: "2000", method: "card", paidAt: todayIn(TZ) });
    await generateFollowUps(C.tenantId);
    expect((await tasksFor(C, p)).find((x) => x.kind === "unpaid_balance")).toMatchObject({ status: "completed", autoResolved: true });
  });

  it("archived patients get no tasks and their open tasks are dismissed", async () => {
    const p = (await createPatient(C.owner, patientInput({ firstName: "Arhiva" }))).id;
    await pastAppointment(C, p, 2, "no_show");
    await generateFollowUps(C.tenantId);
    await tenantDb(C.tenantId).patient.update({ where: { id: p }, data: { archivedAt: new Date() } });
    await generateFollowUps(C.tenantId);
    expect((await tasksFor(C, p))[0]).toMatchObject({ status: "dismissed", autoResolved: true });
  });
});

describe("working on tasks", () => {
  it("assigning notifies the assignee; contacts are logged; rescheduled closes; tasks can be reopened", async () => {
    const p = (await createPatient(C.owner, patientInput({ firstName: "Rad" }))).id;
    const t = await createManualTask(C.receptionist, { patientId: p, reason: "Pozvati radi termina", dueDate: todayIn(TZ) });
    expect(t).toMatchObject({ kind: "manual", status: "pending" });
    await assignTask(C.receptionist, t.id, C.assistant.membershipId);
    const notes = await listNotifications(C.assistant);
    expect(notes[0]).toMatchObject({ kind: "followup.assigned", link: `/follow-up/${t.id}` });
    expect((await countOpenTasks(C.assistant)).mine).toBeGreaterThanOrEqual(1);

    await addContact(C.assistant, t.id, { channel: "phone", outcome: "no_answer" });
    expect((await getTask(C.assistant, t.id)).task.status).toBe("contacted");
    await addContact(C.assistant, t.id, { channel: "phone", outcome: "rescheduled", note: "Zakazan za sledeću nedelju" });
    const done = await getTask(C.assistant, t.id);
    expect(done.task.status).toBe("rescheduled");
    expect(done.task.contacts).toHaveLength(2);
    await expectAppError(addContact(C.assistant, t.id, { channel: "sms", outcome: "message_sent" }), "CONFLICT");
    await reopenTask(C.receptionist, t.id);
    expect((await getTask(C.receptionist, t.id)).task.status).toBe("assigned");
  });

  it("dismissing requires a reason; dentists can view but not manage", async () => {
    const p = (await createPatient(C.owner, patientInput({ firstName: "Odbaci" }))).id;
    const t = await createManualTask(C.owner, { patientId: p, reason: "Proveriti", dueDate: todayIn(TZ) });
    await expectAppError(closeTask(C.receptionist, t.id, { status: "dismissed" }), "VALIDATION");
    await expectAppError(closeTask(C.dentist, t.id, { status: "completed" }), "FORBIDDEN");
    await closeTask(C.receptionist, t.id, { status: "dismissed", note: "Pacijent se preselio" });
    expect((await listTasks(C.dentist, { view: "closed" })).map((x) => x.id)).toContain(t.id);
    await expectAppError(createManualTask(C.dentist, { patientId: p, reason: "x", dueDate: todayIn(TZ) }), "FORBIDDEN");
  });

  it("balance tasks are hidden from roles without finance access", async () => {
    const all = await listTasks(C.owner, { view: "open" });
    const assistantView = await listTasks(C.assistant, { view: "open" });
    expect(assistantView.some((t) => t.kind === "unpaid_balance")).toBe(false);
    const balanceTask = await tenantDb(C.tenantId).followUpTask.findFirst({ where: { kind: "unpaid_balance" } });
    if (balanceTask) await expectAppError(getTask(C.assistant, balanceTask.id), "NOT_FOUND");
    expect(all.length).toBeGreaterThanOrEqual(assistantView.length);
  });

  it("other clinics cannot see or touch tasks", async () => {
    const p = (await createPatient(C.owner, patientInput({ firstName: "Tajni" }))).id;
    const t = await createManualTask(C.owner, { patientId: p, reason: "Interno", dueDate: todayIn(TZ) });
    const other = await createTestClinic();
    await expectAppError(getTask(other.owner, t.id), "NOT_FOUND");
    await expectAppError(addContact(other.owner, t.id, { channel: "phone", outcome: "reached" }), "NOT_FOUND");
    await expectAppError(createManualTask(other.owner, { patientId: p, reason: "x", dueDate: todayIn(TZ) }), "VALIDATION");
    await expectAppError(assignTask(C.owner, t.id, other.owner.membershipId), "VALIDATION");
    expect(await listTasks(other.owner)).toHaveLength(0);
  });
});

describe("message drafts", () => {
  it("contain no clinical details and use the clinic's contact", () => {
    const m = buildMessageDraft("follow_up_due", { firstName: "Ana", clinicName: "Ordinacija Osmeh", clinicPhone: "021 000 000", date: "05.12.2026." });
    expect(m).toContain("Ana");
    expect(m).toContain("021 000 000");
    expect(m).toContain("05.12.2026.");
    expect(buildMessageDraft("unpaid_balance", { firstName: "Ana", clinicName: "X", clinicPhone: null, amount: "2.000,00 RSD" })).toContain("2.000,00 RSD");
  });
});

describe("cleanup sanity", () => {
  it("audit log records engine runs without patient data", async () => {
    const logs = await prisma.auditLog.findMany({ where: { tenantId: C.tenantId, action: "followup.generated" } });
    expect(logs.length).toBeGreaterThan(0);
    expect(Object.keys(logs[0].metadata as object).sort()).toEqual(["created", "resolved", "updated"]);
  });
});
