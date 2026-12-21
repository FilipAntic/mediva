import { z } from "zod";
import { signupVerticalSchema } from "./institution";
import { signupSourceSchema } from "./signup-source";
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

/**
 * Ids from a group of checkboxes. When no box is ticked the browser sends nothing at all, so the field is
 * missing (not an empty list): that case gets the same message as an empty selection.
 */
const checkedIds = (message: string) => z.array(uuid, { error: message }).min(1, message);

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

/** Quick add while booking: only the name and (optionally) a phone; the rest is filled in later. */
export const quickPatientSchema = z.object({
  firstName: reqText(80),
  lastName: reqText(80),
  phone: optPhone,
  ignoreDuplicates: checkbox,
});
export type QuickPatientInput = z.infer<typeof quickPatientSchema>;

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
  /** Optional: defaults to the chair's location, else the user's current location. */
  locationId: optUuid,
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
});
export type ClinicSettingsInput = z.infer<typeof clinicSettingsSchema>;

// ── Staff & roles ────────────────────────────────────────────────────────────

export const inviteStaffSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email({ error: MSG.email })),
  fullName: reqText(120),
  title: optText(40),
  roleIds: checkedIds("Izaberite bar jednu ulogu."),
  isProvider: checkbox,
});

export const updateStaffSchema = z.object({
  fullName: reqText(120),
  title: optText(40),
  roleIds: checkedIds("Izaberite bar jednu ulogu."),
  isProvider: checkbox,
});

export const roleSchema = z.object({
  name: reqText(60),
  description: optText(200),
  /** No box ticked → the field is missing → a role without permissions. */
  permissions: z.array(z.string()).max(100).default([]),
});

// ── Scheduling configuration ─────────────────────────────────────────────────

export const providerSchema = z.object({
  displayName: reqText(80),
  color: hexColor,
  active: checkbox,
});
export const resourceSchema = z.object({
  name: reqText(60),
  locationId: uuid,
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

// ── Phase 2: dental / clinical ───────────────────────────────────────────────

import { FINDING_BY_CODE, SURFACES, isFdiTooth } from "./dental";
import { parseAmount } from "./money";

const toothNumber = z.coerce
  .number({ error: "Izaberite zub." })
  .int()
  .refine(isFdiTooth, "Neispravan broj zuba (FDI).");
const optToothNumber = z
  .union([z.literal(""), z.null(), z.coerce.number().int()])
  .optional()
  .transform((v) => (v === "" || v == null ? null : v))
  .refine((v) => v === null || isFdiTooth(v), "Neispravan broj zuba (FDI).");
const surfaces = z
  .union([z.array(z.enum(SURFACES)), z.null()])
  .optional()
  .transform((v) => [...new Set(v ?? [])]);

/** Required money amount ("1.500,00" etc.) → canonical "1500.00". */
export const amount = z
  .union([z.string(), z.number()])
  .transform((v, ctx) => {
    const parsed = parseAmount(String(v));
    if (parsed === null) {
      ctx.addIssue({ code: "custom", message: "Neispravan iznos (npr. 1.500,00)." });
      return z.NEVER;
    }
    return parsed;
  });
export const optAmount = z
  .union([z.string(), z.number(), z.null()])
  .optional()
  .transform((v, ctx) => {
    if (v == null || String(v).trim() === "") return null;
    const parsed = parseAmount(String(v));
    if (parsed === null) {
      ctx.addIssue({ code: "custom", message: "Neispravan iznos (npr. 1.500,00)." });
      return z.NEVER;
    }
    return parsed;
  });

export const odontogramEntrySchema = z
  .object({
    toothNumber,
    surfaces,
    finding: z.string().refine((c) => c in FINDING_BY_CODE, "Izaberite nalaz."),
    note: optText(500),
    visitId: optUuid,
  })
  .transform((v) => ({ ...v, category: FINDING_BY_CODE[v.finding].category, surfaces: FINDING_BY_CODE[v.finding].surfaces ? v.surfaces : [] }));

export const entryStatusSchema = z.object({
  status: z.enum(["resolved", "entered_in_error"]),
  reason: optText(300),
}).refine((v) => v.status !== "entered_in_error" || !!v.reason, { path: ["reason"], message: "Navedite razlog ispravke." });

export const procedureSchema = z.object({
  name: reqText(120),
  code: optText(30),
  category: optText(60),
  scope: z.enum(["tooth", "mouth", "general"]),
  defaultPrice: optAmount,
  active: checkbox,
});

export const PLAN_ITEM_STATUSES = ["planned", "in_progress", "completed", "postponed", "cancelled"] as const;
export const PLAN_PRIORITIES = ["high", "normal", "low"] as const;

export const planSchema = z.object({
  title: reqText(120),
  providerId: optUuid,
  notes: optText(2000),
  patientNote: optText(2000),
});

export const planItemSchema = z.object({
  toothNumber: optToothNumber,
  surfaces,
  procedureId: optUuid,
  description: reqText(300),
  price: optAmount,
  plannedVisits: z.coerce.number().int().min(1, "Najmanje 1 poseta.").max(50).default(1),
  priority: z.enum(PLAN_PRIORITIES).default("normal"),
  estimatedDate: optIsoDate,
  providerId: optUuid,
  notes: optText(1000),
});

export const planItemStatusSchema = z.object({
  status: z.enum(["planned", "in_progress", "postponed", "cancelled"]),
});

export const noteContentSchema = z.object({
  chiefComplaint: optText(2000),
  findings: optText(4000),
  diagnosisCode: optPattern(/^[A-Z]\d{2}(\.\d{1,2})?$/, "Šifra u formatu MKB-10, npr. K02.1", 10),
  diagnosisText: optText(1000),
  treatmentText: optText(4000),
  recommendations: optText(2000),
  followUpDate: optIsoDate,
});
export type NoteContent = z.infer<typeof noteContentSchema>;

export const amendmentSchema = noteContentSchema.extend({
  amendmentReason: reqText(500),
});

export const treatmentSchema = z.object({
  toothNumber: optToothNumber,
  surfaces,
  procedureId: optUuid,
  description: reqText(300),
  price: amount,
  planItemId: optUuid,
  /** Mark the linked plan item as completed. */
  completePlanItem: checkbox,
  notes: optText(1000),
});

export const voidSchema = z.object({ reason: reqText(300) });

export const PAYMENT_METHODS = ["cash", "card", "transfer", "other"] as const;
export const paymentSchema = z.object({
  amount: amount.refine((v) => v !== "0.00", "Iznos mora biti veći od nule."),
  method: z.enum(PAYMENT_METHODS),
  /** Optional: defaults to the user's current location. */
  locationId: optUuid,
  paidAt: isoDate,
  note: optText(300),
  /** Fiscal receipt number from the clinic's fiscal device / ESIR (PFR broj), if already issued. */
  fiscalReceiptNo: optText(80),
  /** The laboratory protocol this payment is for, if any. */
  labProtocolId: optUuid,
});

export const fiscalReceiptSchema = z.object({ fiscalReceiptNo: reqText(80) });

export const DOCUMENT_KINDS = ["xray", "photo", "pdf", "consent", "report", "other"] as const;
export const DOCUMENT_MAX_BYTES = 25 * 1024 * 1024;
export const DOCUMENT_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export const documentInitSchema = z.object({
  kind: z.enum(DOCUMENT_KINDS),
  title: reqText(120),
  fileName: reqText(200),
  mimeType: z.enum(DOCUMENT_MIME_TYPES, { error: "Dozvoljeni formati: JPG, PNG, WEBP, PDF." }),
  sizeBytes: z.coerce.number().int().min(1, "Prazan fajl.").max(DOCUMENT_MAX_BYTES, "Fajl je veći od 25 MB."),
  takenAt: optIsoDate,
  toothNumbers: z.array(toothNumber).max(32).optional().default([]),
});

// ── Phase 4: follow-up ───────────────────────────────────────────────────────

export const FOLLOWUP_STATUSES = ["pending", "assigned", "contacted", "rescheduled", "completed", "dismissed"] as const;
export const CONTACT_CHANNELS = ["phone", "sms", "viber", "whatsapp", "email", "in_person", "other"] as const;
export const CONTACT_OUTCOMES = ["reached", "no_answer", "left_message", "message_sent", "rescheduled", "declined", "wrong_number", "other"] as const;

export const manualTaskSchema = z.object({
  patientId: uuid,
  reason: reqText(300),
  priority: z.enum(PLAN_PRIORITIES).default("normal"),
  dueDate: isoDate,
  assignedToMembershipId: optUuid,
});

export const contactSchema = z.object({
  channel: z.enum(CONTACT_CHANNELS),
  outcome: z.enum(CONTACT_OUTCOMES),
  note: optText(500),
});

export const closeTaskSchema = z.object({
  status: z.enum(["completed", "dismissed", "rescheduled"]),
  note: optText(300),
}).refine((v) => v.status !== "dismissed" || !!v.note, { path: ["note"], message: "Navedite razlog odbacivanja." });

export const followUpSettingsSchema = z.object({
  recallIntervalMonths: z.coerce.number().int().min(1, "Najmanje 1 mesec.").max(36, "Najviše 36 meseci."),
  followUpLeadDays: z.coerce.number().int().min(0).max(60, "Najviše 60 dana."),
});

// ── Platform (operator) ──────────────────────────────────────────────────────

export const TENANT_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

export const planKey = z.enum(["free", "pro", "business"], { error: "Izaberite paket." });

export const onboardTenantSchema = z.object({
  name: reqText(120),
  slug: z.string().trim().toLowerCase().regex(TENANT_SLUG_RE, "3–40 znakova: mala slova, cifre i crtica (ne na početku/kraju)."),
  plan: planKey.default("free"),
  vertical: z.enum(["dental", "laboratory"], { error: "Izaberite vrstu ustanove." }).default("dental"),
  ownerEmail: z.string().trim().toLowerCase().pipe(z.email({ error: MSG.email })),
  ownerName: reqText(120),
  ownerTitle: optText(40),
  ownerIsProvider: checkbox,
  timezone: z.string().trim().default("Europe/Belgrade"),
  modules: z.array(z.string()).default([]),
});

export const tenantStatusSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("active") }),
  z.object({ status: z.literal("suspended"), reason: reqText(300) }),
]);

/** Blank = plan default; a whole number ≥ 0 = custom limit for this clinic; "-" = no limit. */
const optLimit = z
  .string()
  .trim()
  .optional()
  .transform((v, c) => {
    if (!v) return undefined;
    if (v === "-") return null;
    if (!/^\d{1,7}$/.test(v)) {
      c.addIssue({ code: "custom", message: "Ceo broj, prazno (podrazumevano) ili - (bez ograničenja)." });
      return z.NEVER;
    }
    return Number(v);
  });

export const tenantPlanSchema = z.object({
  plan: planKey,
  status: z.enum(["active", "past_due", "cancelled"]),
  billingPeriod: z.enum(["", "monthly", "yearly"]).default("").transform((v) => (v ? v : null)),
  currentPeriodEnd: optIsoDate,
  graceUntil: optIsoDate,
  note: optText(200),
  limit_users: optLimit,
  limit_dentists: optLimit,
  limit_patients: optLimit,
  limit_locations: optLimit,
  limit_storageMb: optLimit,
  limit_aiMinutesPerMonth: optLimit,
  limit_sitePhotos: optLimit,
  modules: z.array(z.string()).default([]),
});

export const upgradeRequestSchema = z.object({
  plan: z.enum(["pro", "business"]),
  trigger: optText(40),
  message: optText(1000),
});

// ── Locations ────────────────────────────────────────────────────────────────

export const locationSchema = z.object({
  name: reqText(80),
  address: optText(200),
  phone: optPhone,
  workingHours: workingHoursSchema,
});

// ── Business (Phase 5) ───────────────────────────────────────────────────────

export const EXPENSE_CATEGORIES = ["supplies", "lab", "rent", "salaries", "utilities", "equipment", "marketing", "taxes", "services", "other"] as const;

export const expenseSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES, { error: "Izaberite kategoriju." }),
  description: reqText(200),
  supplier: optText(120),
  amount: amount.refine((v) => v !== "0.00", "Iznos mora biti veći od nule."),
  method: z.enum(PAYMENT_METHODS),
  paidOn: isoDate,
  documentNo: optText(60),
  /** Empty = whole clinic. */
  locationId: optUuid,
});

export const reportRangeSchema = z
  .object({ from: isoDate, to: isoDate, locationId: optUuid })
  .refine((r) => r.from <= r.to, { message: "Početak mora biti pre kraja.", path: ["to"] });

// ── Self-registration (Free plan) ────────────────────────────────────────────

export const signupSchema = z.object({
  fullName: reqText(120),
  email: z.string().trim().toLowerCase().pipe(z.email({ error: MSG.email })),
  /** Chosen on the website; only preselects the kind of institution in the next step. */
  vertical: signupVerticalSchema,
  /** Campaign the visitor came from (src/lib/signup-source.ts); recorded with the sign-up events only. */
  source: signupSourceSchema,
  /** Honeypot: hidden field, humans leave it empty. */
  website: z.string().optional().default(""),
});

const mustAccept = checkbox.refine((v) => v, "Potrebna je vaša saglasnost.");

export const clinicRegistrationSchema = z.object({
  vertical: signupVerticalSchema,
  clinicName: reqText(120),
  city: reqText(80),
  address: optText(160),
  phone: optPhone,
  title: optText(40),
  isProvider: checkbox,
  acceptTerms: mustAccept,
});

export const onboardingSetupSchema = z.object({
  hours: z.enum(["08-16", "09-17", "08-20", "shifts"]).default("08-16"),
  saturday: checkbox,
  chairs: z.coerce.number().int().min(1, "Najmanje 1.").max(10, "Najviše 10.").default(1),
  slotIntervalMin: z.coerce.number().int().refine((v) => [10, 15, 20, 30].includes(v), "Izaberite 10, 15, 20 ili 30 minuta.").default(15),
});

// ── Clinic website ───────────────────────────────────────────────────────────

/** 3–30 characters: lower-case letters, digits and hyphens, not at the start or end. */
export const SITE_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
export const SITE_LOOKS = ["svetao", "klasican", "topao"] as const;
export const SITE_COLORS = { teal: "#2f7d6d", blue: "#2b5f8a", plum: "#7a4e8c", clay: "#a35a3a", slate: "#3d4a55" } as const;
export type SiteColor = keyof typeof SITE_COLORS;

export const siteSettingsSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(SITE_SLUG_RE, "3–30 znakova: mala slova, brojevi i crtica (ne na početku ni kraju)."),
  look: z.enum(SITE_LOOKS, { error: "Izaberite izgled." }),
  color: z.enum(Object.keys(SITE_COLORS) as [SiteColor, ...SiteColor[]], { error: "Izaberite boju." }),
  about: optText(400),
  showHours: checkbox,
  showServices: checkbox,
  showPrices: checkbox,
  showTeam: checkbox,
  showRequestButton: checkbox,
  hiddenCategories: z.array(z.string().trim().max(120)).max(100).default([]),
  viberPhone: optPhone,
  whatsappPhone: optPhone,
});

export const siteRequestSchema = z.object({
  name: reqText(120),
  phone: z.string().trim().regex(/^\+?[0-9 ()/-]{6,20}$/, MSG.phone),
  preferredTime: z.enum(["", "morning", "afternoon", "any"]).default("").transform((v) => (v ? v : null)),
});

export const SITE_PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** Photos are resized in the browser to ~2000 px before upload; this is the hard server-side ceiling. */
export const SITE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

export const sitePhotoInitSchema = z.object({
  kind: z.enum(["logo", "cover", "gallery", "dentist"]),
  providerId: optUuid,
  mimeType: z.enum(SITE_PHOTO_MIME_TYPES, { error: "Dozvoljene su fotografije JPG, PNG ili WEBP." }),
  sizeBytes: z.coerce.number().int().min(1).max(SITE_PHOTO_MAX_BYTES, "Fotografija je veća od 5 MB."),
}).refine((v) => v.kind !== "dentist" || !!v.providerId, { message: "Izaberite stomatologa.", path: ["providerId"] });

// ── Laboratory ───────────────────────────────────────────────────────────────

/** Most analyses Biohem ever had in one protocol is well below this; it only stops abuse. */
const MAX_ANALYSES_PER_PROTOCOL = 30;
const MAX_ISOLATES_PER_ANALYSIS = 5;

export const labProtocolCreateSchema = z.object({
  patientId: uuid,
  /** Optional: defaults to the user's current location. */
  locationId: optUuid,
  diagnosis: optText(200),
  isPregnant: checkbox,
  referredBy: optText(200),
  testTypeIds: checkedIds("Izaberite bar jednu analizu.")
    .max(MAX_ANALYSES_PER_PROTOCOL, `Najviše ${MAX_ANALYSES_PER_PROTOCOL} analiza u jednom protokolu.`),
});

export const labProtocolDetailsSchema = z.object({
  diagnosis: optText(200),
  isPregnant: checkbox,
  referredBy: optText(200),
});

export const labAddAnalysesSchema = z.object({
  testTypeIds: checkedIds("Izaberite bar jednu analizu.").max(MAX_ANALYSES_PER_PROTOCOL),
});

export const labCancelAnalysisSchema = z.object({ reason: optText(300) });

const labSusceptibilitySchema = z.object({
  antibioticName: reqText(120),
  value: z.enum(["R", "I", "S"], { error: "Izaberite R, I ili S." }),
});

const labIsolateSchema = z
  .object({
    organismName: reqText(120),
    colonyCount: optText(60),
    susceptibilities: z.array(labSusceptibilitySchema).max(100).default([]),
  })
  .refine((iso) => new Set(iso.susceptibilities.map((s) => s.antibioticName)).size === iso.susceptibilities.length, {
    message: "Isti antibiotik je unet dva puta.",
    path: ["susceptibilities"],
  });

export const labResultSchema = z
  .object({
    result: z.enum(["negative", "positive"], { error: "Izaberite negativan ili pozitivan." }),
    comment: optText(2000),
    directive: optText(2000),
    sampledAt: optIsoDate,
    isolates: z.array(labIsolateSchema).max(MAX_ISOLATES_PER_ANALYSIS).default([]),
  })
  .refine((r) => r.result === "positive" || r.isolates.length === 0, {
    message: "Negativan rezultat nema izolovane bakterije.",
    path: ["isolates"],
  });

export const labTestTypeSchema = z.object({
  name: reqText(160),
  groupName: reqText(80),
  price: optAmount,
  active: checkbox,
});

export const labOrganismSchema = z.object({ name: reqText(120) });

export const labAntibioticSchema = z.object({ name: reqText(120), groupName: reqText(120) });

export const labCommentSchema = z.object({ testTypeId: optUuid, text: reqText(500) });

export const LAB_CATALOG_KINDS = ["testType", "organism", "antibiotic", "comment"] as const;
export const labCatalogActiveSchema = z.object({ kind: z.enum(LAB_CATALOG_KINDS), active: checkbox });

export const labResultFooterSchema = z.object({ footer: optText(600) });

export const labBookQuerySchema = z
  .object({
    from: isoDate,
    to: isoDate,
    /** A location id, or "all". */
    location: z.union([z.literal("all"), z.uuid({ error: "Neispravna lokacija." })]).default("all"),
  })
  .refine((r) => r.from <= r.to, { message: "Početak mora biti pre kraja.", path: ["to"] });

/** The reason is optional while Mediva is still being tested with clinics. */
export const supportSessionSchema = z.object({ reason: optText(300) });

/** Passkey name chosen by a platform admin, e.g. the device it lives on. */
export const PASSKEY_NAME_MAX_LENGTH = 40;
export const passkeyNameSchema = z.object({ name: reqText(PASSKEY_NAME_MAX_LENGTH) });
