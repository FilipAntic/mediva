/** Pure helpers for adding a patient quickly while booking (no I/O). */

export interface QuickPatientDraft {
  firstName: string;
  lastName: string;
  phone: string;
}

const HAS_DIGIT = /\d/;

/**
 * Prefills the quick-add form from what was typed into the patient search: digits become the phone, words become
 * the name (first word = first name, the rest = last name). "Marko Nikolić" → Marko / Nikolić; "064 123 456" → phone.
 */
export function draftFromSearch(query: string): QuickPatientDraft {
  const text = query.trim().replace(/\s+/g, " ");
  if (!text) return { firstName: "", lastName: "", phone: "" };
  if (HAS_DIGIT.test(text) && !/[a-zA-ZčćžšđČĆŽŠĐ]/.test(text)) return { firstName: "", lastName: "", phone: text };
  const [firstName, ...rest] = text.split(" ");
  return { firstName, lastName: rest.join(" "), phone: "" };
}

/** Basic data a front desk should ask for on the first visit, when it is missing. */
export const BASIC_FIELD_LABELS = { dateOfBirth: "datum rođenja", phone: "telefon" } as const;
export type BasicField = keyof typeof BASIC_FIELD_LABELS;

/** Which basic fields are missing (empty list = the record is complete enough). */
export function missingBasics(patient: { dateOfBirth: Date | string | null; phone: string | null }): BasicField[] {
  const missing: BasicField[] = [];
  if (!patient.dateOfBirth) missing.push("dateOfBirth");
  if (!patient.phone?.trim()) missing.push("phone");
  return missing;
}
