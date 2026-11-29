import { z } from "zod";

/**
 * One lead form for three intentions (presentation, early access, general question), shared by browser and server.
 * Error messages are KEYS (forms.errors.*), translated in the UI.
 */
export const REQUEST_TYPES = ["demo", "early", "contact"] as const;
export type RequestType = (typeof REQUEST_TYPES)[number];
export const CLINIC_TYPES = ["dental", "general", "specialist", "physio", "lab", "other"] as const;
export const COUNTRIES = ["RS", "BA", "ME", "HR", "MK", "SI", "other"] as const;

const req = (max: number) => z.string({ error: "required" }).trim().min(1, "required").max(max, "tooLong");

export const leadSchema = z
  .object({
    requestType: z.enum(REQUEST_TYPES, { error: "required" }),
    name: req(120),
    email: z.string({ error: "required" }).trim().min(1, "required").max(200, "tooLong").pipe(z.email({ error: "email" })),
    clinicName: req(160),
    clinicType: z.enum(CLINIC_TYPES, { error: "required" }),
    country: z.enum(COUNTRIES, { error: "required" }),
    message: z.string().trim().max(2000, "tooLong").optional().transform((v) => v || undefined),
    consent: z.literal("on", { error: "consent" }),
  })
  // A general question needs the question itself.
  .refine((v) => v.requestType !== "contact" || !!v.message, { path: ["message"], message: "required" });

export type FieldErrors = Partial<Record<string, string>>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const k = String(issue.path[0] ?? "form");
    if (!out[k]) out[k] = ["required", "email", "tooLong", "consent"].includes(issue.message) ? issue.message : "required";
  }
  return out;
}

export type LeadFormState =
  | { status: "idle" }
  | { status: "invalid"; errors: FieldErrors }
  | { status: "error"; reason: "tooFast" | "rateLimited" | "server" }
  | { status: "success" }
  | { status: "dev" };
