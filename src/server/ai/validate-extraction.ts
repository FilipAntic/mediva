import { locateEvidence } from "@/lib/ai/evidence";
import { addDays, addMonthsKeepDay, isIsoDate } from "@/lib/dates";
import { isFdiTooth } from "@/lib/dental";
import type { ExtractionOutput } from "./types";

export const NOTE_FIELDS = ["chiefComplaint", "findings", "diagnosisCode", "diagnosisText", "treatmentText", "recommendations"] as const;
export type NoteField = (typeof NOTE_FIELDS)[number] | "followUpDate";

const MAX_LEN: Record<(typeof NOTE_FIELDS)[number], number> = {
  chiefComplaint: 2000, findings: 4000, diagnosisCode: 10, diagnosisText: 1000, treatmentText: 4000, recommendations: 2000,
};

export interface DraftField {
  value: string;
  evidence: string | null;
  uncertain: boolean;
}

export interface ValidatedExtraction {
  fields: Partial<Record<NoteField, DraftField>>;
  unassigned: string | null;
  warnings: string[];
}

const LABEL: Record<NoteField, string> = {
  chiefComplaint: "Razlog dolaska", findings: "Klinički nalaz", diagnosisCode: "Šifra dijagnoze", diagnosisText: "Dijagnoza",
  treatmentText: "Urađeno", recommendations: "Preporuke", followUpDate: "Kontrola",
};

/**
 * Server-side safety net around AI output. Nothing reaches the draft unless it can be traced to the transcript:
 * - every value needs an evidence quote that can be found in the (normalized) transcript → otherwise dropped;
 *   word endings may differ (Serbian cases), and the stored evidence is the transcript's own words
 * - tooth numbers in a value must be valid FDI numbers and must appear in the transcript → otherwise flagged
 * - diagnosis codes only in ICD-10 shape; follow-up computed deterministically from the visit date
 */
export function validateExtraction(out: ExtractionOutput, normalizedTranscript: string, visitDate: string): ValidatedExtraction {
  const transcriptNumbers = new Set(normalizedTranscript.match(/\b\d{1,3}\b/g) ?? []);
  const fields: ValidatedExtraction["fields"] = {};
  const warnings: string[] = [];

  for (const key of NOTE_FIELDS) {
    const f = out[key];
    const value = f.value?.trim();
    if (!value) continue;
    const evidence = locateEvidence(f.evidence, normalizedTranscript);
    if (!evidence) {
      warnings.push(`${LABEL[key]}: AI predlog je odbačen jer se izvor ne nalazi u diktatu.`);
      continue;
    }
    let uncertain = f.uncertain;
    if (key === "diagnosisCode" && !/^[A-Z]\d{2}(\.\d{1,2})?$/.test(value)) {
      warnings.push(`${LABEL[key]}: neispravan format šifre — odbačeno.`);
      continue;
    }
    // Tooth numbers mentioned in the value must be real FDI teeth that were actually dictated.
    for (const m of value.match(/\b[1-8][1-8]\b/g) ?? []) {
      if (!isFdiTooth(Number(m)) || !transcriptNumbers.has(m)) {
        uncertain = true;
        warnings.push(`${LABEL[key]}: proverite broj zuba ${m} — nije jasno izgovoren u diktatu.`);
      }
    }
    fields[key] = { value: value.slice(0, MAX_LEN[key]), evidence, uncertain };
  }

  const fu = out.followUp;
  if (fu.amount != null || fu.date) {
    // Date arithmetic is deterministic and done here, never by the model.
    const fromPeriod =
      fu.amount == null || fu.amount < 1 ? null
      : fu.unit === "days" && fu.amount <= 365 ? addDays(visitDate, fu.amount)
      : fu.unit === "weeks" && fu.amount <= 52 ? addDays(visitDate, fu.amount * 7)
      : fu.unit === "months" && fu.amount <= 24 ? addMonthsKeepDay(visitDate, fu.amount)
      : null;
    const evidence = locateEvidence(fu.evidence, normalizedTranscript);
    if (!evidence) {
      warnings.push(`${LABEL.followUpDate}: AI predlog je odbačen jer se izvor ne nalazi u diktatu.`);
    } else if (fu.date && isIsoDate(fu.date)) {
      fields.followUpDate = { value: fu.date, evidence, uncertain: fu.uncertain };
    } else if (fromPeriod) {
      fields.followUpDate = { value: fromPeriod, evidence, uncertain: fu.uncertain };
    } else {
      warnings.push(`${LABEL.followUpDate}: neispravan rok — odbačeno.`);
    }
  }

  const unassigned = out.unassigned?.trim() || null;
  return { fields, unassigned, warnings };
}
