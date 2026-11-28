import type { ClinicalExtractionProvider, ExtractionOutput, SpeechToTextProvider } from "./types";

/**
 * Test providers (development and automated tests only — never used in production).
 * The fake transcriber ignores the audio and returns a fixed synthetic dictation.
 */
export const SYNTHETIC_DICTATION =
  "Pacijent, zub trideset šest. Urađeno čišćenje kanala, ispiranje i postavljen privremeni lek. Kontrola za sedam dana.";

export function fakeStt(text = SYNTHETIC_DICTATION): SpeechToTextProvider {
  return {
    name: "test",
    async transcribe() {
      return { text, model: "test-stt", languageCode: "srp", durationSec: 6 };
    },
  };
}

const empty = () => ({ value: null, evidence: null, uncertain: false });

/** Simple rule-based extractor: finds "zub NN …" sentences and "kontrola za N dana". Quotes are verbatim. */
export function fakeExtractor(override?: Partial<ExtractionOutput>): ClinicalExtractionProvider {
  return {
    name: "test",
    async extract(t) {
      const sentences = t.split(/(?<=\.)\s+/).map((s) => s.trim()).filter(Boolean);
      const done = sentences.find((s) => /urađen|postavljen|izvađen|plombiran/i.test(s)) ?? null;
      const tooth = sentences.find((s) => /\bzub \d{2}\b/i.test(s)) ?? null;
      const fu = t.match(/kontrola za (\d{1,3}) dana/i);
      const output: ExtractionOutput = {
        chiefComplaint: empty(),
        findings: tooth ? { value: tooth.replace(/^Pacijent,\s*/i, ""), evidence: tooth.match(/zub \d{2}/i)![0], uncertain: false } : empty(),
        diagnosisCode: empty(),
        diagnosisText: empty(),
        treatmentText: done ? { value: done, evidence: done.replace(/\.$/, ""), uncertain: false } : empty(),
        recommendations: fu ? { value: `Kontrola za ${fu[1]} dana.`, evidence: fu[0], uncertain: false } : empty(),
        followUp: fu
          ? { amount: Number(fu[1]), unit: "days", date: null, evidence: fu[0], uncertain: false }
          : { amount: null, unit: null, date: null, evidence: null, uncertain: false },
        unassigned: null,
        ...override,
      };
      return { output, model: "test-extractor", inputTokens: null, outputTokens: null };
    },
  };
}
