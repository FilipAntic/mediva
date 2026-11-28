import { describe, expect, it } from "vitest";
import { appointmentInputSchema, clinicSettingsSchema,
  locationSchema, patientCreateSchema, toFieldErrors } from "@/lib/validation";

describe("patient validation", () => {
  it("trims, nulls empty optionals and parses checkboxes", () => {
    const r = patientCreateSchema.parse({ firstName: "  Ana ", lastName: "Ilić", email: "", phone: " ", consentRemindersSms: "on" });
    expect(r).toMatchObject({ firstName: "Ana", email: null, phone: null, consentRemindersSms: true, consentRemindersEmail: false, sex: "unknown" });
  });
  it("rejects bad JMBG, e-mail, phone and future birth dates with field messages", () => {
    const r = patientCreateSchema.safeParse({ firstName: "", lastName: "X", nationalId: "1234567890123", email: "nope", phone: "abc", dateOfBirth: "2999-01-01" });
    expect(r.success).toBe(false);
    const errors = toFieldErrors(r.error!);
    expect(Object.keys(errors).sort()).toEqual(["dateOfBirth", "email", "firstName", "nationalId", "phone"]);
  });
});

describe("gender options", () => {
  it("accepts female, male and unknown only", () => {
    for (const sex of ["female", "male", "unknown"]) expect(patientCreateSchema.safeParse({ firstName: "A", lastName: "B", sex }).success).toBe(true);
    expect(patientCreateSchema.safeParse({ firstName: "A", lastName: "B", sex: "other" }).success).toBe(false);
  });
});

describe("appointment validation", () => {
  const base = { patientId: crypto.randomUUID(), providerId: crypto.randomUUID(), date: "2026-12-01", startTime: "09:00", durationMin: "30" };
  it("coerces duration and accepts empty optional ids", () => {
    expect(appointmentInputSchema.parse({ ...base, resourceId: "", appointmentTypeId: "" })).toMatchObject({ durationMin: 30, resourceId: null, allowOverlap: false });
  });
  it("rejects invalid time, date and duration bounds", () => {
    expect(appointmentInputSchema.safeParse({ ...base, startTime: "25:00" }).success).toBe(false);
    expect(appointmentInputSchema.safeParse({ ...base, date: "2026-13-01" }).success).toBe(false);
    expect(appointmentInputSchema.safeParse({ ...base, durationMin: "2" }).success).toBe(false);
    expect(appointmentInputSchema.safeParse({ ...base, durationMin: "1000" }).success).toBe(false);
  });
});

describe("clinic settings validation", () => {
  const base = { name: "Ordinacija", timezone: "Europe/Belgrade", slotIntervalMin: "15", workingHours: { "1": [{ start: "08:00", end: "16:00" }] } };
  it("accepts valid settings", () => {
    expect(clinicSettingsSchema.safeParse(base).success).toBe(true);
  });
  it("rejects unknown timezones, reversed hours and bad PIB", () => {
    expect(clinicSettingsSchema.safeParse({ ...base, timezone: "Mars/Olympus" }).success).toBe(false);
    expect(locationSchema.safeParse({ name: "Centar", workingHours: { "1": [{ start: "16:00", end: "08:00" }] } }).success).toBe(false);
    expect(locationSchema.safeParse({ name: "Centar", workingHours: { "1": [{ start: "08:00", end: "16:00" }] } }).success).toBe(true);
    expect(clinicSettingsSchema.safeParse({ ...base, taxId: "123" }).success).toBe(false);
  });
});
