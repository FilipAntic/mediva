import { beforeAll, describe, expect, it } from "vitest";
import { createPatient } from "@/server/services/patients";
import {
  changeAppointmentStatus, createAppointment, findAvailableSlots, listAppointments, updateAppointment,
} from "@/server/services/scheduling/appointments";
import { tenantDb } from "@/server/db/tenant-db";
import { zonedToUtc, utcToZoned } from "@/lib/dates";
import { createTestClinic, expectAppError, patientInput, type TestClinic } from "../helpers";

let C: TestClinic;
let p1: string;
let p2: string;
// 2031-03-03 is a Monday (working hours 08:00–20:00 by default).
const DAY = "2031-03-03";
const book = (over: Record<string, unknown> = {}) =>
  createAppointment(C.receptionist, { patientId: p1, providerId: C.providerId, date: DAY, startTime: "09:00", durationMin: 30, ...over });

beforeAll(async () => {
  C = await createTestClinic();
  p1 = (await createPatient(C.owner, patientInput({ firstName: "Prvi" }))).id;
  p2 = (await createPatient(C.owner, patientInput({ firstName: "Drugi" }))).id;
});

describe("conflict detection", () => {
  it("stores times in UTC from the clinic's local time", async () => {
    const { appointment } = await book({ startTime: "08:00", resourceId: C.chairId });
    expect(appointment.startsAt.toISOString()).toBe(zonedToUtc(DAY, "08:00", "Europe/Belgrade").toISOString());
    expect(utcToZoned(appointment.endsAt, "Europe/Belgrade").time).toBe("08:30");
  });

  it("rejects provider double booking but allows back-to-back", async () => {
    await book({ startTime: "10:00" });
    const e = await expectAppError(book({ startTime: "10:15", patientId: p2 }), "CONFLICT");
    expect(e.details?.canOverride).toBe(false);
    await book({ startTime: "10:30", patientId: p2 });
  });

  it("rejects chair double booking across different doctors", async () => {
    await book({ startTime: "12:00", resourceId: C.chairId });
    await expectAppError(book({ startTime: "12:00", providerId: C.provider2Id, resourceId: C.chairId, patientId: p2 }), "CONFLICT");
    await book({ startTime: "12:00", providerId: C.provider2Id, resourceId: C.chair2Id, patientId: p2 });
  });

  it("cancelled and no-show appointments free the slot", async () => {
    const { appointment } = await book({ startTime: "14:00" });
    await changeAppointmentStatus(C.receptionist, appointment.id, { status: "cancelled", reason: "Pacijent otkazao" });
    await book({ startTime: "14:00", patientId: p2 });
  });

  it("is race-safe: of 5 simultaneous bookings for one slot exactly one succeeds", async () => {
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => book({ startTime: "16:00" })));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of results) if (r.status === "rejected") expect((r.reason as { code?: string }).code).toBe("CONFLICT");
  });

  it("the database exclusion constraint blocks overlaps even if application checks are bypassed", async () => {
    const db = tenantDb(C.tenantId);
    const start = zonedToUtc("2031-03-04", "09:00", "Europe/Belgrade");
    await db.appointment.create({ data: { tenantId: C.tenantId, patientId: p1, providerId: C.providerId, locationId: C.locationId, startsAt: start, endsAt: new Date(+start + 1_800_000) } });
    await expect(
      db.appointment.create({ data: { tenantId: C.tenantId, patientId: p2, providerId: C.providerId, locationId: C.locationId, startsAt: new Date(+start + 600_000), endsAt: new Date(+start + 2_400_000) } }),
    ).rejects.toThrow(/Appointment_no_provider_overlap|23P01|exclusion/);
  });

  it("with double booking enabled, overlaps require explicit confirmation", async () => {
    const D = await createTestClinic();
    await tenantDb(D.tenantId).tenantSettings.update({ where: { tenantId: D.tenantId }, data: { allowDoubleBooking: true } });
    const pid = (await createPatient(D.owner, patientInput())).id;
    const base = { patientId: pid, providerId: D.providerId, date: DAY, startTime: "09:00", durationMin: 30 };
    await createAppointment(D.owner, base);
    const e = await expectAppError(createAppointment(D.owner, base), "CONFLICT");
    expect(e.details?.canOverride).toBe(true);
    const { appointment } = await createAppointment(D.owner, { ...base, allowOverlap: "on" });
    expect(appointment.allowOverlap).toBe(true);
  });

  it("flags bookings outside working hours without blocking them", async () => {
    const r = await book({ startTime: "21:00" });
    expect(r.outsideWorkingHours).toBe(true);
    expect((await book({ startTime: "11:00" })).outsideWorkingHours).toBe(false);
  });
});

describe("editing and status workflow", () => {
  it("reschedules with conflict checks that ignore the appointment itself", async () => {
    const { appointment } = await book({ date: "2031-03-05", startTime: "09:00" });
    await book({ date: "2031-03-05", startTime: "10:00", patientId: p2 });
    await updateAppointment(C.receptionist, appointment.id, { patientId: p1, providerId: C.providerId, date: "2031-03-05", startTime: "09:15", durationMin: 30 });
    await expectAppError(
      updateAppointment(C.receptionist, appointment.id, { patientId: p1, providerId: C.providerId, date: "2031-03-05", startTime: "09:45", durationMin: 30 }),
      "CONFLICT",
    );
  });

  it("follows the allowed status flow and blocks invalid transitions", async () => {
    const { appointment } = await book({ date: "2031-03-06" });
    const onTheDay = zonedToUtc("2031-03-06", "09:05", "Europe/Belgrade");
    await changeAppointmentStatus(C.receptionist, appointment.id, { status: "confirmed" });
    await changeAppointmentStatus(C.receptionist, appointment.id, { status: "arrived" }, onTheDay);
    await changeAppointmentStatus(C.dentist, appointment.id, { status: "in_progress" }, onTheDay);
    const done = await changeAppointmentStatus(C.dentist, appointment.id, { status: "completed" }, onTheDay);
    expect(done.status).toBe("completed");
    await expectAppError(changeAppointmentStatus(C.owner, appointment.id, { status: "cancelled" }), "CONFLICT");
    await expectAppError(
      updateAppointment(C.owner, appointment.id, { patientId: p1, providerId: C.providerId, date: "2031-03-06", startTime: "11:00", durationMin: 30 }),
      "CONFLICT",
    );
  });

  it("does not allow arrival / completion / no-show before the appointment's day", async () => {
    const { appointment } = await book({ date: "2031-03-07" });
    const dayBefore = zonedToUtc("2031-03-06", "18:00", "Europe/Belgrade");
    await expectAppError(changeAppointmentStatus(C.owner, appointment.id, { status: "arrived" }, dayBefore), "CONFLICT");
    await expectAppError(changeAppointmentStatus(C.owner, appointment.id, { status: "no_show" }, dayBefore), "CONFLICT");
  });

  it("re-checks conflicts when restoring a cancelled appointment", async () => {
    const { appointment } = await book({ date: "2031-03-10" });
    await changeAppointmentStatus(C.owner, appointment.id, { status: "cancelled" });
    await book({ date: "2031-03-10", patientId: p2 });
    await expectAppError(changeAppointmentStatus(C.owner, appointment.id, { status: "scheduled" }), "CONFLICT");
  });

  it("stores the cancellation reason", async () => {
    const { appointment } = await book({ date: "2031-03-11" });
    const c = await changeAppointmentStatus(C.owner, appointment.id, { status: "cancelled", reason: "Bolest" });
    expect(c.cancelReason).toBe("Bolest");
  });
});

describe("availability and listing", () => {
  it("suggests only free slots inside working hours", async () => {
    const date = "2031-03-12";
    await book({ date, startTime: "08:00", durationMin: 60 });
    const slots = await findAvailableSlots(C.receptionist, { date, providerId: C.providerId, durationMin: 30 }, new Date("2031-01-01T00:00:00Z"));
    const times = slots.map((s) => utcToZoned(s, "Europe/Belgrade").time);
    expect(times[0]).toBe("09:00");
    expect(times.at(-1)).toBe("19:30");
    expect(times).not.toContain("08:30");
  });

  it("lists appointments by local date range and rejects oversized ranges", async () => {
    const list = await listAppointments(C.receptionist, { from: DAY, to: DAY });
    expect(list.length).toBeGreaterThan(3);
    expect(list.every((a) => utcToZoned(a.startsAt, "Europe/Belgrade").date === DAY)).toBe(true);
    await expectAppError(listAppointments(C.receptionist, { from: "2031-01-01", to: "2031-12-31" }), "VALIDATION");
  });
});
