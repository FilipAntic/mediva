import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { resolveTenantContext } from "@/server/auth/tenant-context";
import { createPatient } from "@/server/services/patients";
import { createAppointment, findAvailableSlots, listAppointments, updateAppointment } from "@/server/services/scheduling/appointments";
import { saveResource } from "@/server/services/settings";
import { recordPayment } from "@/server/services/finance";
import { startVisit } from "@/server/services/clinical/visits";
import { resolveLocationId, saveLocation, setLocationActive, setPrimaryLocation } from "@/server/services/locations";
import { utcToZoned } from "@/lib/dates";
import { createTestClinic, ctxFor, expectAppError, patientInput, type TestClinic } from "../helpers";

const MONDAY = "2031-03-03";
const TUESDAY = "2031-03-04";

let C: TestClinic;
let other: TestClinic;
let liman: string; // second location: closed on Mondays, Tue 12–20
let limanChair: string;
let patientId: string;

beforeAll(async () => {
  C = await createTestClinic("Dve lokacije");
  other = await createTestClinic("Druga klinika");
  patientId = (await createPatient(C.owner, patientInput({ firstName: "Lokacija" }))).id;
  const l = await saveLocation(C.owner, null, {
    name: "Liman", address: "Bulevar 2", workingHours: { "1": [], "2": [{ start: "12:00", end: "20:00" }] },
  });
  liman = l.id;
  limanChair = (await saveResource(C.owner, null, { name: "Stolica 1", kind: "chair", active: "on", locationId: liman })).id;
});

const book = (ctx = C.receptionist, over: Record<string, unknown> = {}) =>
  createAppointment(ctx, { patientId, providerId: C.providerId, date: TUESDAY, startTime: "13:00", durationMin: 30, ...over });

describe("locations", () => {
  it("a new clinic has exactly one primary location with the default hours, and chairs live there", async () => {
    const locs = await tenantDb(C.tenantId).location.findMany({ where: { isPrimary: true } });
    expect(locs).toHaveLength(1);
    expect(C.owner.locationId).toBe(locs[0].id);
    const chairs = await tenantDb(C.tenantId).resource.findMany({ where: { locationId: locs[0].id } });
    expect(chairs.length).toBe(2);
    // Same chair name is fine at another location.
    expect((await tenantDb(C.tenantId).resource.findUnique({ where: { id: limanChair } }))?.name).toBe("Stolica 1");
  });

  it("the current location comes from the user's choice, validated against the clinic's active locations", async () => {
    const r = await resolveTenantContext(C.receptionist.userId, C.tenantId, {}, liman);
    expect(r.kind === "ok" && r.ctx.locationId).toBe(liman);
    expect(r.kind === "ok" && r.ctx.locationCount).toBe(2);
    // Another clinic's location id is ignored → primary.
    const r2 = await resolveTenantContext(C.receptionist.userId, C.tenantId, {}, other.locationId);
    expect(r2.kind === "ok" && r2.ctx.locationId).toBe(C.locationId);
    await expectAppError(resolveLocationId(C.receptionist, other.locationId), "VALIDATION");
  });

  it("an appointment takes the chair's location; a chair at another location is rejected", async () => {
    const { appointment } = await book(C.receptionist, { resourceId: limanChair });
    expect(appointment.locationId).toBe(liman);
    const e = await expectAppError(book(C.receptionist, { resourceId: limanChair, locationId: C.locationId, startTime: "15:00" }), "VALIDATION");
    expect(e.fieldErrors?.resourceId).toBeTruthy();
    // Without a chair: the user's current location.
    const atLiman = await ctxFor(C.receptionist.userId, C.tenantId).then(() => resolveTenantContext(C.receptionist.userId, C.tenantId, {}, liman));
    if (atLiman.kind !== "ok") throw new Error("ctx");
    const { appointment: a2 } = await book(atLiman.ctx, { startTime: "16:00" });
    expect(a2.locationId).toBe(liman);
    const { appointment: a3 } = await book(C.receptionist, { startTime: "08:00", date: MONDAY });
    expect(a3.locationId).toBe(C.locationId);
  });

  it("the database rejects an appointment whose chair is at a different location", async () => {
    const start = new Date("2031-05-05T08:00:00Z");
    await expect(
      prisma.appointment.create({
        data: { tenantId: C.tenantId, patientId, providerId: C.providerId, resourceId: limanChair, locationId: C.locationId, startsAt: start, endsAt: new Date(+start + 1_800_000) },
      }),
    ).rejects.toThrow();
  });

  it("working hours and free slots come from the appointment's location", async () => {
    const monday = await book(C.receptionist, { resourceId: limanChair, date: MONDAY, startTime: "10:00", providerId: C.provider2Id });
    expect(monday.outsideWorkingHours).toBe(true); // Liman is closed on Mondays
    const slots = await findAvailableSlots(C.receptionist, { date: TUESDAY, providerId: C.provider2Id, locationId: liman, durationMin: 30 }, new Date("2031-01-01T00:00:00Z"));
    const times = slots.map((s) => utcToZoned(s, "Europe/Belgrade").time);
    expect(times[0]).toBe("12:00");
    expect(times).not.toContain("09:00");
  });

  it("a doctor cannot be in two places at once", async () => {
    await book(C.receptionist, { date: "2031-03-11", startTime: "13:00", resourceId: limanChair });
    const primaryChair = (await tenantDb(C.tenantId).resource.findFirstOrThrow({ where: { locationId: C.locationId } })).id;
    await expectAppError(book(C.receptionist, { date: "2031-03-11", startTime: "13:15", resourceId: primaryChair }), "CONFLICT");
  });

  it("the calendar can be filtered by location", async () => {
    const atLiman = await listAppointments(C.receptionist, { from: TUESDAY, to: TUESDAY, locationId: liman });
    expect(atLiman.length).toBeGreaterThan(0);
    expect(atLiman.every((a) => a.locationId === liman)).toBe(true);
  });

  it("editing keeps the location unless the chair or location changes", async () => {
    const { appointment } = await book(C.receptionist, { date: "2031-03-18", startTime: "14:00", resourceId: limanChair });
    const { appointment: moved } = await updateAppointment(C.receptionist, appointment.id, {
      patientId, providerId: C.providerId, date: "2031-03-18", startTime: "14:30", durationMin: 30, resourceId: "",
    });
    expect(moved.locationId).toBe(liman);
  });

  it("visits and payments record where they happened", async () => {
    const r = await resolveTenantContext(C.dentist.userId, C.tenantId, {}, liman);
    if (r.kind !== "ok") throw new Error("ctx");
    const v = await startVisit(r.ctx, patientId, { providerId: C.provider2Id });
    expect(v.locationId).toBe(liman);
    const p = await recordPayment(C.receptionist, patientId, { amount: "500", method: "cash", paidAt: "2026-11-01" });
    expect(p.locationId).toBe(C.locationId);
  });

  it("a chair with appointments cannot be moved to another location", async () => {
    const e = await expectAppError(saveResource(C.owner, limanChair, { name: "Stolica Liman", kind: "chair", active: "on", locationId: C.locationId }), "VALIDATION");
    expect(e.fieldErrors?.locationId).toContain("ne može se premestiti");
  });

  it("primary and deactivation rules", async () => {
    await expectAppError(setLocationActive(C.owner, C.locationId, false), "CONFLICT"); // primary
    await expectAppError(setLocationActive(C.owner, liman, false, new Date("2031-01-01T00:00:00Z")), "CONFLICT"); // upcoming appointments
    const empty = await saveLocation(C.owner, null, { name: "Novi Sad 3", workingHours: {} });
    await setLocationActive(C.owner, empty.id, false);
    await expectAppError(setPrimaryLocation(C.owner, empty.id), "CONFLICT"); // inactive cannot be primary
    await expectAppError(book(C.receptionist, { locationId: empty.id, startTime: "18:00" }), "VALIDATION"); // inactive location
    await setPrimaryLocation(C.owner, liman);
    const primaries = await tenantDb(C.tenantId).location.findMany({ where: { isPrimary: true } });
    expect(primaries.map((l) => l.id)).toEqual([liman]);
    await expectAppError(saveLocation(C.receptionist, null, { name: "X", workingHours: {} }), "FORBIDDEN");
    await expectAppError(saveLocation(C.owner, null, { name: "Liman", workingHours: {} }), "VALIDATION"); // duplicate name
  });

  it("the database allows only one primary location per clinic", async () => {
    await expect(tenantDb(C.tenantId).location.updateMany({ data: { isPrimary: true } })).rejects.toThrow();
  });
});
