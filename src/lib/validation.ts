import { z } from "zod";
import { isIsoDate, isTime } from "./dates";
import { isValidJmbg } from "./jmbg";

/**
 * Validation schemas. Used on the server for every write; may also be reused on the client.
 * Error messages are in Serbian (Latin).
 */

const MSG = {
  required: "Obavezno polje.",
  tooLong: (n: number) => `Najviše ${n} karaktera.`,
  email: "Neispravna e-mail adresa.",
  phone: "Neispravan broj telefona.",
  date: "Neispravan datum.",
  time: "Neispravno vreme.",
  jmbg: "Neispravan JMBG (13 cifara, kontrolni broj).",
};

/** Required trimmed text. */
export const reqText = (max: number) =>
  z.string({ error: MSG.required }).trim().min(1, MSG.required).max(max, MSG.tooLong(max));

/** Optional trimmed text; empty string → null. */
export const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, MSG.tooLong(max))
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

const optPattern = (re: RegExp, message: string, max = 120) =>
  optText(max).refine((v) => v === null || re.test(v), message);

export const optEmail = optText(160).refine((v) => v === null || z.email().safeParse(v).success, MSG.email);
export const optPhone = optPattern(/^\+?[0-9 ()/-]{6,20}$/, MSG.phone, 20);

export const isoDate = z.string().refine(isIsoDate, MSG.date);
export const optIsoDate = optText(10).refine((v) => v === null || isIsoDate(v), MSG.date);
export const timeHHmm = z.string().refine(isTime, MSG.time);
export const uuid = z.uuid({ error: "Neispravan identifikator." });
export const optUuid = z
  .union([z.literal(""), z.uuid({ error: "Neispravan identifikator." })])
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

/** Checkbox value from FormData ("on" / "true") → boolean. */
export const checkbox = z
  .union([z.boolean(), z.string()])
  .optional()
  .nullable()
  .transform((v) => v === true || v === "on" || v === "true" || v === "1");

export const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Boja mora biti u formatu #RRGGBB.");

// ── Patients ─────────────────────────────────────────────────────────────────

export const SEX_VALUES = ["female", "male", "unknown"] as const;

export const patientInputSchema = z.object({
  firstName: reqText(80),
  lastName: reqText(80),
  dateOfBirth: optIsoDate.refine((v) => v === null || v <= new Date().toISOString().slice(0, 10), "Datum rođenja ne može biti u budućnosti."),
  sex: z.enum(SEX_VALUES).default("unknown"),
  nationalId: optText(13).refine((v) => v === null || isValidJmbg(v), MSG.jmbg),
  phone: optPhone,
  email: optEmail,
  address: optText(200),
  city: optText(80),
  adminNote: optText(1000),
});
export type PatientInput = z.infer<typeof patientInputSchema>;

export const patientCreateSchema = patientInputSchema.extend({
  consentRemindersSms: checkbox,
  consentRemindersEmail: checkbox,
});
export type PatientCreateInput = z.infer<typeof patientCreateSchema>;

export const medicalProfileSchema = z.object({
  allergies: optText(2000),
  chronicConditions: optText(2000),
  medications: optText(2000),
  medicalNotes: optText(4000),
});
export type MedicalProfileInput = z.infer<typeof medicalProfileSchema>;

export const CONSENT_TYPES = ["reminders_sms", "reminders_email", "marketing"] as const;
export const consentSchema = z.object({
  type: z.enum(CONSENT_TYPES),
  granted: checkbox,
  note: optText(300),
});

export const patientListQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  page: z.coerce.number().int().min(1).max(10000).optional().default(1),
  pageSize: z.coerce.number().int().min(5).max(100).optional().default(25),
  archived: checkbox,
});

// ── Appointments ─────────────────────────────────────────────────────────────

export const APPOINTMENT_STATUSES = [
  "scheduled", "confirmed", "arrived", "in_progress", "completed", "cancelled", "no_show",
] as const;
export type AppointmentStatusValue = (typeof APPOINTMENT_STATUSES)[number];

export const appointmentInputSchema = z.object({
  patientId: uuid,
  providerId: uuid,
  resourceId: optUuid,
  appointmentTypeId: optUuid,
  date: isoDate,
  startTime: timeHHmm,
  durationMin: z.coerce
    .number({ error: "Unesite trajanje." })
    .int()
    .min(5, "Najkraće trajanje je 5 minuta.")
    .max(720, "Najduže trajanje je 12 sati."),
  notes: optText(1000),
  /** Explicit confirmation to overlap another appointment (only if clinic allows it). */
  allowOverlap: checkbox,
});
export type AppointmentInput = z.infer<typeof appointmentInputSchema>;

export const appointmentStatusChangeSchema = z.object({
  status: z.enum(APPOINTMENT_STATUSES),
  reason: optText(300),
  allowOverlap: checkbox,
});

// ── Clinic settings ──────────────────────────────────────────────────────────

const interval = z.object({ start: timeHHmm, end: timeHHmm }).refine((i) => i.start < i.end, "Kraj mora biti posle početka.");
export const workingHoursSchema = z.partialRecord(
  z.enum(["1", "2", "3", "4", "5", "6", "7"]),
  z.array(interval).max(3),
);
export type WorkingHours = z.infer<typeof workingHoursSchema>;

export const clinicSettingsSchema = z.object({
  name: reqText(120),
  timezone: z.string().refine((tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Nepoznata vremenska zona."),
  slotIntervalMin: z.coerce.number().refine((n) => [5, 10, 15, 20, 30, 60].includes(n), "Neispravan interval."),
  allowDoubleBooking: checkbox,
  address: optText(200),
  phone: optPhone,
  email: optEmail,
  taxId: optPattern(/^\d{9}$/, "PIB ima 9 cifara.", 9),
  registrationNo: optPattern(/^\d{8}$/, "Matični broj ima 8 cifara.", 8),
  workingHours: workingHoursSchema,
});
export type ClinicSettingsInput = z.infer<typeof clinicSettingsSchema>;

// ── Staff & roles ────────────────────────────────────────────────────────────

export const inviteStaffSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email({ error: MSG.email })),
  fullName: reqText(120),
  title: optText(40),
  roleIds: z.array(uuid).min(1, "Izaberite bar jednu ulogu."),
  isProvider: checkbox,
});

export const updateStaffSchema = z.object({
  fullName: reqText(120),
  title: optText(40),
  roleIds: z.array(uuid).min(1, "Izaberite bar jednu ulogu."),
  isProvider: checkbox,
});

export const roleSchema = z.object({
  name: reqText(60),
  description: optText(200),
  permissions: z.array(z.string()).max(100),
});

// ── Scheduling configuration ─────────────────────────────────────────────────

export const providerSchema = z.object({
  displayName: reqText(80),
  color: hexColor,
  active: checkbox,
});
export const resourceSchema = z.object({
  name: reqText(60),
  kind: z.enum(["chair", "room"]),
  active: checkbox,
});
export const appointmentTypeSchema = z.object({
  name: reqText(60),
  defaultDurationMin: z.coerce.number().int().min(5).max(720),
  color: hexColor,
  active: checkbox,
});

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Map Zod issues to { field: message } (first message per top-level field). */
export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? String(issue.path[0]) : "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
