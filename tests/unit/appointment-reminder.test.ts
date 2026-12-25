import { describe, expect, it } from "vitest";
import { describeReminder, planAppointmentReminder, reminderDay, type ReminderCandidate } from "@/lib/reminders/appointment-reminder";

const BELGRADE = "Europe/Belgrade";

function candidate(overrides: Partial<ReminderCandidate> = {}): ReminderCandidate {
  return {
    startsAt: new Date("2026-12-26T09:30:00Z"), // 10:30 in Belgrade
    status: "scheduled",
    patientPhone: "064 123 4567",
    hasReminderConsent: true,
    clinicName: "Ordinacija Osmeh",
    timeZone: BELGRADE,
    ...overrides,
  };
}

describe("which day gets reminders", () => {
  it("is tomorrow in the clinic's time zone", () => {
    const day = reminderDay(new Date("2026-12-25T08:00:00Z"), BELGRADE);

    expect(day.date).toBe("2026-12-26");
    expect(day.start).toEqual(new Date("2026-12-25T23:00:00Z"));
    expect(day.end).toEqual(new Date("2026-12-26T23:00:00Z"));
  });

  it("follows the local date, not the UTC date, just before midnight", () => {
    // 23:30 UTC on the 25th is already 00:30 on the 26th in Belgrade.
    expect(reminderDay(new Date("2026-12-25T23:30:00Z"), BELGRADE).date).toBe("2026-12-27");
  });

  it("is a 23-hour day when the clocks go forward", () => {
    const day = reminderDay(new Date("2027-03-27T08:00:00Z"), BELGRADE);

    expect(day.date).toBe("2027-03-28");
    expect(day.end.getTime() - day.start.getTime()).toBe(23 * 60 * 60 * 1000);
  });
});

describe("planning one appointment's reminder", () => {
  it("sends the clinic name, the date and the local time", () => {
    expect(planAppointmentReminder(candidate())).toEqual({
      kind: "send",
      toDigits: "381641234567",
      templateParameters: ["Ordinacija Osmeh", "subota, 26. decembar 2026.", "10:30"],
    });
  });

  it("also reminds confirmed appointments", () => {
    expect(planAppointmentReminder(candidate({ status: "confirmed" })).kind).toBe("send");
  });

  it("ignores appointments that are cancelled, missed or already under way", () => {
    for (const status of ["cancelled", "no_show", "arrived", "in_progress", "completed"] as const) {
      expect(planAppointmentReminder(candidate({ status }))).toEqual({ kind: "ignore" });
    }
  });

  it("skips a patient without consent to reminders, before looking at the phone", () => {
    expect(planAppointmentReminder(candidate({ hasReminderConsent: false, patientPhone: null }))).toEqual({ kind: "skip", reason: "no_consent" });
  });

  it("skips a patient without a usable phone number", () => {
    expect(planAppointmentReminder(candidate({ patientPhone: null }))).toEqual({ kind: "skip", reason: "invalid_phone" });
    expect(planAppointmentReminder(candidate({ patientPhone: "123" }))).toEqual({ kind: "skip", reason: "invalid_phone" });
  });

  it("keeps an international number as it is", () => {
    const plan = planAppointmentReminder(candidate({ patientPhone: "+387 61 234 567" }));

    expect(plan).toMatchObject({ kind: "send", toDigits: "38761234567" });
  });
});

describe("what the appointment page says about the reminder", () => {
  it("tells reception the reminder is still to come", () => {
    expect(describeReminder(null, true)).toBe("Šalje se dan pre termina, ujutru");
    expect(describeReminder(null, false)).toBe("Nije poslat");
  });

  it("shows the outcome and the reason a reminder was skipped", () => {
    expect(describeReminder({ status: "sent", skipReason: null }, true)).toBe("Poslat");
    expect(describeReminder({ status: "failed", skipReason: null }, true)).toBe("Nije poslat: greška pri slanju");
    expect(describeReminder({ status: "skipped", skipReason: "no_consent" }, true)).toBe("Nije poslat: pacijent nema saglasnost za podsetnike");
    expect(describeReminder({ status: "skipped", skipReason: "invalid_phone" }, true)).toBe("Nije poslat: nema ispravan broj telefona");
  });
});
