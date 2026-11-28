/**
 * AI provider abstractions (Phase 3). Vendors are swappable: the rest of the app only sees these interfaces.
 */
import { z } from "zod/v4";

export interface TranscriptionResult {
  text: string;
  model: string;
  languageCode: string | null;
  durationSec: number | null;
}

export interface SpeechToTextProvider {
  readonly name: string;
  transcribe(audio: Uint8Array, mimeType: string): Promise<TranscriptionResult>;
}

/** One extracted note field: the value, the verbatim quote it came from, and an uncertainty flag. */
const field = z.object({
  value: z.string().nullable().describe("Field text in Serbian (Latin script), or null if not dictated."),
  evidence: z.string().nullable().describe("Exact words copied verbatim from the transcript that support the value, or null."),
  uncertain: z.boolean().describe("true if the speech was unclear or the value is a guess the dentist must check."),
});

export const extractionOutputSchema = z.object({
  chiefComplaint: field,
  findings: field,
  diagnosisCode: field.describe("ICD-10 code ONLY if a code was explicitly dictated; otherwise value null."),
  diagnosisText: field,
  treatmentText: field,
  recommendations: field,
  followUp: z.object({
    amount: z.number().int().nullable().describe("Relative follow-up period amount as dictated (e.g. 'za 6 meseci' → 6), else null."),
    unit: z.enum(["days", "weeks", "months"]).nullable().describe("Unit of the relative period, else null."),
    date: z.string().nullable().describe("Follow-up date YYYY-MM-DD only if an explicit calendar date was dictated, else null."),
    evidence: z.string().nullable(),
    uncertain: z.boolean(),
  }),
  unassigned: z.string().nullable().describe("Dictated clinical content that fits no field, verbatim, or null."),
});

export type ExtractionOutput = z.infer<typeof extractionOutputSchema>;

export interface ExtractionResult {
  output: ExtractionOutput;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
}

export interface ClinicalExtractionProvider {
  readonly name: string;
  extract(normalizedTranscript: string): Promise<ExtractionResult>;
}

export class AIProviderError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "AIProviderError";
  }
}
