import { z } from "zod";

/**
 * Website form validation, shared by browser and server. Error messages are KEYS (forms.errors.*), translated in
 * the UI, so validation is localized in both languages.
 */
export const LEAD_KINDS = ["demo", "contact", "early"] as const;
export type LeadFormKind = (typeof LEAD_KINDS)[number];
export const CLINIC_TYPES = ["dental", "general", "specialist", "physio", "lab", "other"] as const;
export const COUNTRIES = ["RS", "BA", "ME", "HR", "MK", "SI", "other"] as const;

const req = (max: number) => z.string({ error: "required" }).trim().min(1, "required").max(max, "tooLong");
const opt = (max: number) => z.string().trim().max(max, "tooLong").optional().transform((v) => v || undefined);

const common = {
  name: req(120),
  email: z.string({ error: "required" }).trim().min(1, "required").max(200, "tooLong").pipe(z.email({ error: "email" })),
  consent: z.literal("on", { error: "consent" }),
};

export const leadSchemas = {
  demo: z.object({ ...common, clinicName: req(160), clinicType: z.enum(CLINIC_TYPES, { error: "required" }), country: z.enum(COUNTRIES, { error: "required" }), message: opt(2000) }),
  early: z.object({ ...common, clinicName: req(160), clinicType: z.enum(CLINIC_TYPES, { error: "required" }), country: z.enum(COUNTRIES, { error: "required" }), message: opt(2000) }),
  contact: z.object({ ...common, clinicName: opt(160), message: req(2000) }),
} satisfies Record<LeadFormKind, z.ZodType>;

export type FieldErrors = Partial<Record<string, string>>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const k = String(issue.path[0] ?? "form");
    if (!out[k]) out[k] = issue.message === "required" || issue.message === "email" || issue.message === "tooLong" || issue.message === "consent" ? issue.message : "required";
  }
  return out;
}

export type LeadFormState =
  | { status: "idle" }
  | { status: "invalid"; errors: FieldErrors }
  | { status: "error"; reason: "tooFast" | "rateLimited" | "server" }
  | { status: "success" }
  | { status: "dev" };
