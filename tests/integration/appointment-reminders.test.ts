import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient, recordConsent } from "@/server/services/patients";
import {
  createRandomCalendarCode,
  findReminderCalendarAppointment,
  getAppointmentReminder,
  hasActiveReminderModule,
  sendDueWhatsAppReminders,
  sendWhatsAppRemindersForTenant,
  type ReminderDeps,
} from "@/server/services/appointment-reminders";
import type { TemplateMessage } from "@/server/whatsapp/client";
import { addDays, todayIn, zonedToUtc } from "@/lib/dates";
import { createTestClinic, patientInput, type TestClinic } from "../helpers";

const TZ = "Europe/Belgrade";
let C: TestClinic;

beforeAll(async () => {
  C = await createTestClinic("Ordinacija Podsetnik");
});

function recordingDeps(sent: TemplateMessage[], fail = false): ReminderDeps {
  return {
    now: new Date(),
    createCalendarCode: createRandomCalendarCode,
    sendTemplate: async (message) => {
      sent.push(message);
      if (fail) throw new Error("WhatsApp send failed (HTTP 400, code 131026): Message undeliverable");
      return { messageId: `wamid.${sent.length}` };
    },
  };
}

async function tomorrowAppointment(patientId: string, time: string, status: "scheduled" | "cancelled" = "scheduled") {
  const startsAt = zonedToUtc(addDays(todayIn(TZ), 1), time, TZ);
  return tenantDb(C.tenantId).appointment.create({
    data: { tenantId: C.tenantId, patientId, providerId: C.providerId, locationId: C.locationId, startsAt, endsAt: new Date(+startsAt + 30 * 60_000), status },
  });
}

async function patient(firstName: string, options: { consent: boolean; phone?: string | null }) {
  const { id } = await createPatient(C.owner, patientInput({ firstName, phone: options.phone === undefined ? "064 123 4567" : options.phone }));
  if (options.consent) await recordConsent(C.owner, id, { type: "reminders_sms", granted: true });
  return id;
}

const reminderOf = (appointmentId: string) => tenantDb(C.tenantId).appointmentReminder.findMany({ where: { appointmentId } });

describe("WhatsApp reminders for tomorrow", () => {
  it("sends one reminder to a patient who agreed, and never a second one", async () => {
    const appointment = await tomorrowAppointment(await patient("Saglasan", { consent: true }), "10:30");
    const sent: TemplateMessage[] = [];

    await sendWhatsAppRemindersForTenant(C.tenantId, recordingDeps(sent));
    await sendWhatsAppRemindersForTenant(C.tenantId, recordingDeps(sent));

    const mine = sent.filter((m) => m.parameters[2] === "10:30");
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ toDigits: "381641234567", parameters: ["Ordinacija Podsetnik", expect.any(String), "10:30"] });
    expect(await reminderOf(appointment.id)).toEqual([expect.objectContaining({ status: "sent", providerMessageId: expect.stringMatching(/^wamid\./) })]);
  });

  it("records why a reminder was not sent", async () => {
    const noConsent = await tomorrowAppointment(await patient("Bez saglasnosti", { consent: false }), "11:00");
    const noPhone = await tomorrowAppointment(await patient("Bez broja", { consent: true, phone: null }), "11:30");

    await sendWhatsAppRemindersForTenant(C.tenantId, recordingDeps([]));

    expect(await reminderOf(noConsent.id)).toEqual([expect.objectContaining({ status: "skipped", skipReason: "no_consent" })]);
    expect(await reminderOf(noPhone.id)).toEqual([expect.objectContaining({ status: "skipped", skipReason: "invalid_phone" })]);
  });

  it("does not remind a cancelled appointment", async () => {
    const cancelled = await tomorrowAppointment(await patient("Otkazao", { consent: true }), "12:00", "cancelled");

    await sendWhatsAppRemindersForTenant(C.tenantId, recordingDeps([]));

    expect(await reminderOf(cancelled.id)).toEqual([]);
  });

  it("records a failed send with Meta's error and does not retry it on the next run", async () => {
    const appointment = await tomorrowAppointment(await patient("Neuspeh", { consent: true }), "13:00");
    const attempts: TemplateMessage[] = [];

    await sendWhatsAppRemindersForTenant(C.tenantId, recordingDeps(attempts, true));
    await sendWhatsAppRemindersForTenant(C.tenantId, recordingDeps(attempts, true));

    expect(attempts.filter((m) => m.parameters[2] === "13:00")).toHaveLength(1);
    expect(await reminderOf(appointment.id)).toEqual([expect.objectContaining({ status: "failed", lastError: expect.stringContaining("131026") })]);
  });

  it("reminds again when the appointment is moved to another time", async () => {
    const appointment = await tomorrowAppointment(await patient("Pomeren", { consent: true }), "14:00");
    await sendWhatsAppRemindersForTenant(C.tenantId, recordingDeps([]));
    const movedTo = zonedToUtc(addDays(todayIn(TZ), 1), "15:00", TZ);
    await tenantDb(C.tenantId).appointment.update({ where: { id: appointment.id }, data: { startsAt: movedTo, endsAt: new Date(+movedTo + 30 * 60_000) } });

    await sendWhatsAppRemindersForTenant(C.tenantId, recordingDeps([]));

    expect((await reminderOf(appointment.id)).map((r) => r.status)).toEqual(["sent", "sent"]);
  });
});

describe("reminder on the appointment page", () => {
  it("shows the reminder of the current start time only", async () => {
    const appointment = await tomorrowAppointment(await patient("Na stranici", { consent: true }), "17:00");
    await sendWhatsAppRemindersForTenant(C.tenantId, recordingDeps([]));

    expect(await getAppointmentReminder(C.receptionist, appointment)).toMatchObject({ status: "sent" });
    expect(await getAppointmentReminder(C.receptionist, { id: appointment.id, startsAt: new Date(+appointment.startsAt + 3_600_000) })).toBeNull();
  });
});

describe("which clinics get reminders", () => {
  it("only a clinic the platform approved and the owner switched on", async () => {
    const clinic = await createTestClinic("Ordinacija Odobrena");
    expect(await hasActiveReminderModule(clinic.tenantId)).toBe(false);

    await prisma.tenantModule.upsert({
      where: { tenantId_module: { tenantId: clinic.tenantId, module: "whatsapp_reminders" } },
      create: { tenantId: clinic.tenantId, module: "whatsapp_reminders", available: true, enabled: false },
      update: { available: true, enabled: false },
    });
    expect(await hasActiveReminderModule(clinic.tenantId)).toBe(false);

    await prisma.tenantModule.update({ where: { tenantId_module: { tenantId: clinic.tenantId, module: "whatsapp_reminders" } }, data: { enabled: true } });
    expect(await hasActiveReminderModule(clinic.tenantId)).toBe(true);
  });

  it("the daily run leaves clinics without the module alone", async () => {
    const appointment = await tomorrowAppointment(await patient("Bez modula", { consent: true }), "16:00");

    await sendDueWhatsAppReminders(recordingDeps([]));

    expect(await reminderOf(appointment.id)).toEqual([]);
  });
});

describe("Dodaj u kalendar link", () => {
  it("sends the reminder's calendar code as the button's link and stores it", async () => {
    const appointment = await tomorrowAppointment(await patient("Kalendar", { consent: true }), "18:00");
    const sent: TemplateMessage[] = [];

    await sendWhatsAppRemindersForTenant(C.tenantId, recordingDeps(sent));

    const [reminder] = await reminderOf(appointment.id);
    expect(reminder.calendarCode).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(sent.find((m) => m.parameters[2] === "18:00")?.urlButtonSuffix).toBe(reminder.calendarCode);
  });

  it("gives a skipped reminder no calendar code", async () => {
    const appointment = await tomorrowAppointment(await patient("Bez koda", { consent: false }), "18:30");

    await sendWhatsAppRemindersForTenant(C.tenantId, recordingDeps([]));

    expect((await reminderOf(appointment.id))[0].calendarCode).toBeNull();
  });

  it("opens the appointment at its current time, with the clinic and the location's address only", async () => {
    const appointment = await tomorrowAppointment(await patient("Pomeren kalendar", { consent: true }), "19:00");
    await sendWhatsAppRemindersForTenant(C.tenantId, recordingDeps([]));
    const [reminder] = await reminderOf(appointment.id);
    await tenantDb(C.tenantId).location.update({ where: { id: C.locationId }, data: { address: "Ljermontova 13, Beograd" } });
    const movedTo = new Date(+appointment.startsAt + 30 * 60_000);
    await tenantDb(C.tenantId).appointment.update({ where: { id: appointment.id }, data: { startsAt: movedTo, endsAt: new Date(+movedTo + 30 * 60_000) } });

    const found = await findReminderCalendarAppointment(reminder.calendarCode!);

    expect(found).toEqual({
      uid: `${reminder.id}@mediva.rs`,
      clinicName: "Ordinacija Podsetnik",
      startsAt: movedTo,
      endsAt: new Date(+movedTo + 30 * 60_000),
      status: "scheduled",
      address: "Ljermontova 13, Beograd",
      timeZone: TZ,
    });
  });

  it("finds nothing for an unknown or malformed code", async () => {
    expect(await findReminderCalendarAppointment("nepostojeci0000000000x")).toBeNull();
    expect(await findReminderCalendarAppointment("../../etc")).toBeNull();
  });

  it("finds nothing once the clinic is no longer active", async () => {
    const clinic = await createTestClinic("Ordinacija Ugašena");
    const { id: patientId } = await createPatient(clinic.owner, patientInput({ firstName: "Ugašen", phone: "064 123 4567" }));
    await recordConsent(clinic.owner, patientId, { type: "reminders_sms", granted: true });
    const startsAt = zonedToUtc(addDays(todayIn(TZ), 1), "10:00", TZ);
    await tenantDb(clinic.tenantId).appointment.create({
      data: { tenantId: clinic.tenantId, patientId, providerId: clinic.providerId, locationId: clinic.locationId, startsAt, endsAt: new Date(+startsAt + 30 * 60_000) },
    });
    await sendWhatsAppRemindersForTenant(clinic.tenantId, recordingDeps([]));
    const [reminder] = await tenantDb(clinic.tenantId).appointmentReminder.findMany();
    await prisma.tenant.update({ where: { id: clinic.tenantId }, data: { status: "suspended" } });

    expect(await findReminderCalendarAppointment(reminder.calendarCode!)).toBeNull();
  });
});

describe("calendar code collision", () => {
  it("fails loudly instead of treating a repeated code as an already sent reminder", async () => {
    const clinic = await createTestClinic("Ordinacija Isti Kod");
    for (const [firstName, time] of [["Prvi kod", "10:00"], ["Drugi kod", "11:00"]]) {
      const { id: patientId } = await createPatient(clinic.owner, patientInput({ firstName, phone: "064 123 4567" }));
      await recordConsent(clinic.owner, patientId, { type: "reminders_sms", granted: true });
      const startsAt = zonedToUtc(addDays(todayIn(TZ), 1), time, TZ);
      await tenantDb(clinic.tenantId).appointment.create({
        data: { tenantId: clinic.tenantId, patientId, providerId: clinic.providerId, locationId: clinic.locationId, startsAt, endsAt: new Date(+startsAt + 30 * 60_000) },
      });
    }
    const code = createRandomCalendarCode();
    const sent: TemplateMessage[] = [];

    const run = sendWhatsAppRemindersForTenant(clinic.tenantId, { ...recordingDeps(sent), createCalendarCode: () => code });

    await expect(run).rejects.toThrow();
    expect(sent).toHaveLength(1);
    expect(await tenantDb(clinic.tenantId).appointmentReminder.count()).toBe(1);
  });
});
