import { describe, expect, it } from "vitest";
import { buildResultDocument, printableText, type ResultDocumentInput } from "@/lib/lab/result-document";

const base: ResultDocumentInput = {
  lab: { name: "Laboratorija Primer", locationName: "Preševo", address: "Ulica 1", phone: null, email: null, taxId: "123", footer: "Važi bez pečata i potpisa" },
  protocol: { number: 184, year: 2026, createdAt: new Date("2026-12-11T09:00:00Z") },
  patient: { firstName: "Ana", lastName: "Primer", dateOfBirth: new Date("1994-03-14T00:00:00Z"), nationalId: null, sex: "female" },
  analyses: [],
  antibioticGroups: [
    { groupName: "Penicilini", names: ["Ampicilin", "Amoksicilin"] },
    { groupName: "Fluorohinoloni", names: ["Ciprofloksacin"] },
  ],
  timezone: "Europe/Belgrade",
};

describe("result document", () => {
  it("prints the protocol number with six digits and the patient's data", () => {
    const doc = buildResultDocument(base);

    expect(doc.patientRows).toContainEqual(["Broj protokola", "000184"]);
    expect(doc.patientRows).toContainEqual(["Pol", "Ženski"]);
    expect(doc.lab.contactLines).toEqual(["Preševo", "Ulica 1", "PIB: 123"]);
  });

  it("a negative result shows its comment, as Biohem did", () => {
    const doc = buildResultDocument({ ...base, analyses: [{ name: "Urinokultura", result: "negative", comment: "Sterilan.", isolates: [] }] });

    expect(doc.analyses[0]).toMatchObject({ resultLine: "Sterilan.", comment: null, antibiograms: [] });
    expect(doc.legend).toEqual([]);
  });

  it("a positive result names the organism and prints the antibiogram in catalog order", () => {
    const doc = buildResultDocument({
      ...base,
      analyses: [{
        name: "Urinokultura", result: "positive", comment: "Kontrola posle terapije.",
        isolates: [{ organismName: "Escherichia coli", colonyCount: ">10^5 CFU/ml", susceptibilities: [
          { antibioticName: "Ciprofloksacin", value: "I" }, { antibioticName: "Ampicilin", value: "R" }, { antibioticName: "Stari lek", value: "S" },
        ] }],
      }],
    });

    const section = doc.analyses[0];
    expect(section.resultLine).toBe("Escherichia coli >10^5 CFU/ml");
    expect(section.comment).toBe("Kontrola posle terapije.");
    expect(section.antibiograms[0].groups).toEqual([
      { groupName: "Penicilini", rows: [["Ampicilin", "R"]] },
      { groupName: "Fluorohinoloni", rows: [["Ciprofloksacin", "I"]] },
      { groupName: "Ostalo", rows: [["Stari lek", "S"]] },
    ]);
    expect(doc.legend).toHaveLength(3);
  });

  it("a positive result without organisms says POZITIVAN", () => {
    const doc = buildResultDocument({ ...base, analyses: [{ name: "Bris", result: "positive", comment: null, isolates: [] }] });

    expect(doc.analyses[0].resultLine).toBe("POZITIVAN");
  });
});

describe("printable text", () => {
  it("writes out characters the font cannot draw", () => {
    const noGreek = (cp: number) => cp < 0x370;

    expect(printableText("Streptococcus β haemolyticus", noGreek)).toBe("Streptococcus beta haemolyticus");
    expect(printableText("č ć š ž đ", noGreek)).toBe("č ć š ž đ");
  });
});
