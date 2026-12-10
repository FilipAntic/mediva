import { describe, expect, it } from "vitest";
import { cyrillicToLatin, foldForMatch, normalizeTranscript } from "@/lib/ai/normalize";
import { validateExtraction } from "@/server/ai/validate-extraction";
import type { ExtractionOutput } from "@/server/ai/types";

describe("normalizeTranscript", () => {
  it("turns spoken tooth numbers into FDI digits", () => {
    expect(normalizeTranscript("Pacijent, zub trideset šest. Karijes.")).toBe("Pacijent, zub 36. Karijes.");
    expect(normalizeTranscript("zub trideset i sest")).toBe("zub 36");
    expect(normalizeTranscript("Zub tri šest, okluzalno.")).toBe("Zub 36, okluzalno.");
    expect(normalizeTranscript("zubu četiri sedam")).toBe("zubu 47");
    expect(normalizeTranscript("zub dvadeset osam izvađen")).toBe("zub 28 izvađen");
  });
  it("converts time spans and leaves ordinary words alone", () => {
    expect(normalizeTranscript("Kontrola za sedam dana.")).toBe("Kontrola za 7 dana.");
    expect(normalizeTranscript("kontrola za dve nedelje")).toBe("kontrola za 2 nedelje");
    expect(normalizeTranscript("Jedan zub je osetljiv, pet je u redu")).toBe("Jedan zub je osetljiv, pet je u redu");
    expect(normalizeTranscript("dvanaest")).toBe("12");
  });
  it("does not misread digit pairs that are not teeth", () => {
    expect(normalizeTranscript("zub devet devet")).toBe("zub devet devet");
  });
  it("transliterates Cyrillic", () => {
    expect(cyrillicToLatin("Љубомир Његош, џеп")).toBe("Ljubomir Njegoš, džep");
    expect(normalizeTranscript("Зуб тридесет шест")).toBe("Zub 36");
  });
  it("folds for robust quote matching", () => {
    expect(foldForMatch("Urađeno: čišćenje kanala!")).toBe("uradjeno ciscenje kanala");
  });
});

const empty = { value: null, evidence: null, uncertain: false };
const base = (o: Partial<ExtractionOutput>): ExtractionOutput => ({
  chiefComplaint: empty, findings: empty, diagnosisCode: empty, diagnosisText: empty, treatmentText: empty, recommendations: empty,
  followUp: { amount: null, unit: null, date: null, evidence: null, uncertain: false }, unassigned: null, ...o,
});
const T = "Pacijent, zub 36. Urađeno čišćenje kanala, ispiranje i postavljen privremeni lek. Kontrola za 7 dana.";

describe("follow-up periods", () => {
  const t = "Kontrola za 6 meseci. Kontrola za 2 nedelje.";
  const fu = (amount: number, unit: "days" | "weeks" | "months", evidence: string) =>
    validateExtraction(base({ followUp: { amount, unit, date: null, evidence, uncertain: false } }), t, "2026-11-28").fields.followUpDate?.value;
  it("computes calendar-aware dates deterministically", () => {
    expect(fu(6, "months", "Kontrola za 6 meseci")).toBe("2027-05-28");
    expect(fu(2, "weeks", "Kontrola za 2 nedelje")).toBe("2026-12-12");
  });
});

describe("validateExtraction (anti-hallucination)", () => {
  it("keeps values whose evidence is verbatim in the transcript and computes follow-up from the visit date", () => {
    const v = validateExtraction(base({
      treatmentText: { value: "Zub 36: čišćenje kanala, ispiranje, privremeni lek.", evidence: "Urađeno čišćenje kanala, ispiranje", uncertain: false },
      followUp: { amount: 7, unit: "days", date: null, evidence: "Kontrola za 7 dana", uncertain: false },
    }), T, "2026-11-28");
    expect(v.fields.treatmentText?.value).toContain("zub 36".replace("z", "Z"));
    expect(v.fields.followUpDate?.value).toBe("2026-12-05");
    expect(v.warnings).toEqual([]);
  });
  it("drops values whose evidence is not in the transcript (invented content)", () => {
    const v = validateExtraction(base({
      diagnosisText: { value: "Akutni pulpitis", evidence: "akutni pulpitis", uncertain: false },
      findings: { value: "Karijes", evidence: null, uncertain: false },
    }), T, "2026-11-28");
    expect(v.fields.diagnosisText).toBeUndefined();
    expect(v.fields.findings).toBeUndefined();
    expect(v.warnings).toHaveLength(2);
  });
  it("keeps a value whose evidence changed a word ending and stores the transcript's own words as evidence", () => {
    const t = "Pacijent se javlja zbog bola u donjoj vilici koji traje oko 5 dana.";
    const v = validateExtraction(base({
      chiefComplaint: { value: "Bol u donjoj vilici, oko 5 dana.", evidence: "bol u donjoj vilici koji traje oko 5 dana", uncertain: false },
    }), t, "2026-11-28");
    expect(v.fields.chiefComplaint?.value).toBe("Bol u donjoj vilici, oko 5 dana.");
    expect(v.fields.chiefComplaint?.evidence).toBe("bola u donjoj vilici koji traje oko 5 dana");
    expect(v.warnings).toEqual([]);
  });
  it("matches evidence on whole words only", () => {
    const v = validateExtraction(base({ findings: { value: "x", evidence: "anala, isp", uncertain: false } }), T, "2026-11-28");
    expect(v.fields.findings).toBeUndefined();
  });
  it("flags tooth numbers that were not dictated or are not FDI teeth", () => {
    const v = validateExtraction(base({ findings: { value: "Zub 46 i zub 36", evidence: "zub 36", uncertain: false } }), T, "2026-11-28");
    expect(v.fields.findings?.uncertain).toBe(true);
    expect(v.warnings.join(" ")).toContain("46");
  });
  it("rejects malformed diagnosis codes and implausible follow-up periods", () => {
    const t = "Dijagnoza K02.1 karijes dentina. Kontrola za 900 dana.";
    const v = validateExtraction(base({
      diagnosisCode: { value: "karijes", evidence: "karijes dentina", uncertain: false },
      followUp: { amount: 900, unit: "days", date: null, evidence: "Kontrola za 900 dana", uncertain: false },
    }), t, "2026-11-28");
    expect(v.fields.diagnosisCode).toBeUndefined();
    expect(v.fields.followUpDate).toBeUndefined();
  });
});
