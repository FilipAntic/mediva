import { describe, expect, it } from "vitest";
import type { AppointmentStatus } from "@prisma/client";
import { decideEventAction, isShownInGoogleCalendar, providersToSync } from "@/server/google/sync-plan";

const doctorA = "11111111-1111-4111-8111-111111111111";
const doctorB = "22222222-2222-4222-8222-222222222222";
const membershipA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const membershipB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("which appointments appear in Google Calendar", () => {
  it.each<AppointmentStatus>(["scheduled", "confirmed", "arrived", "in_progress", "completed"])("shows a %s appointment", (status) => {
    expect(isShownInGoogleCalendar(status)).toBe(true);
  });

  it.each<AppointmentStatus>(["cancelled", "no_show"])("removes a %s appointment", (status) => {
    expect(isShownInGoogleCalendar(status)).toBe(false);
  });
});

describe("which doctors' calendars a change touches", () => {
  it("touches the doctor's calendar for a new appointment", () => {
    expect(providersToSync(null, { providerId: doctorA })).toEqual([doctorA]);
  });

  it("touches only the same doctor's calendar when the doctor stays", () => {
    expect(providersToSync({ providerId: doctorA }, { providerId: doctorA })).toEqual([doctorA]);
  });

  it("touches the old and the new doctor's calendar when the appointment moves to another doctor", () => {
    expect(providersToSync({ providerId: doctorA }, { providerId: doctorB })).toEqual([doctorB, doctorA]);
  });
});

describe("what the job does in one calendar", () => {
  const ownedByA = { status: "scheduled" as AppointmentStatus, providerMembershipId: membershipA };

  it("creates or updates the event when the appointment is active and belongs to this calendar's doctor", () => {
    expect(decideEventAction(ownedByA, membershipA)).toBe("upsert");
  });

  it("removes the event when the appointment is cancelled or a no-show", () => {
    expect(decideEventAction({ ...ownedByA, status: "cancelled" }, membershipA)).toBe("remove");
    expect(decideEventAction({ ...ownedByA, status: "no_show" }, membershipA)).toBe("remove");
  });

  it("removes the event from the old doctor's calendar after the appointment moved to another doctor", () => {
    expect(decideEventAction(ownedByA, membershipB)).toBe("remove");
  });

  it("removes the event when the appointment's doctor has no login (no membership)", () => {
    expect(decideEventAction({ ...ownedByA, providerMembershipId: null }, membershipA)).toBe("remove");
  });

  it("removes the event when the appointment no longer exists", () => {
    expect(decideEventAction(null, membershipA)).toBe("remove");
  });
});
