import { describe, expect, it } from "vitest";
import { buildResultDocument, printableText, type ResultDocumentInput } from "@/lib/lab/result-document";

const base: ResultDocumentInput = {
  lab: { name: "Laboratorija Primer", locationName: "Preševo", address: "Ulica 1", phone: "017 000", email: null, taxId: "123", footer: "Važi bez pečata i potpisa" },
  protocol: { number: 184, year: 2026, createdAt: new Date("2026-12-11T08:31:00Z"), completedAt: new Date("2026-12-11T14:02:00Z"), diagnosis: "N39.0", referredBy: null },
  patient: { firstName: "Ana", lastName: "Primer", patientNumber: 4512, dateOfBirth: new Date("1994-03-14T00:00:00Z"), nationalId: null, sex: "female" },
  analyses: [],
  antibioticGroups: [
    { groupName: "Penicilini", names: ["Ampicilin", "Amoksicilin"] },
    { groupName: "Fluorohinoloni", names: ["Ciprofloksacin"] },
  ],
  timezone: "Europe/Belgrade",
};

describe("result document", () => {
  it("labels the protocol and lists the patient's data", () => {
    const doc = buildResultDocument(base);

    expect(doc.protocolLabel).toBe("000184 / 2026");
    expect(doc.lab.contactLines).toEqual(["Preševo, Ulica 1", "017 000", "PIB 123"]);
    expect(doc.patientRows).toContainEqual(["Evidencioni broj", "4512"]);
    expect(doc.patientRows).toContainEqual(["Uputio", "Po sopstvenom zahtevu"]);
    expect(doc.patientRows).toContainEqual(["Uzorak primljen", "11.12.2026. 09:31"]);
  });

  it("does not repeat a town the address already names", () => {
    const doc = buildResultDocument({ ...base, lab: { ...base.lab, locationName: "Niš", address: "Ulica 1, Niš" } });

    expect(doc.lab.contactLines[0]).toBe("Ulica 1, Niš");
  });

  it("a negative result shows NEGATIVAN with its comment", () => {
    const doc = buildResultDocument({ ...base, analyses: [{ name: "Urinokultura", result: "negative", comment: "Sterilan.", isolates: [] }] });

    expect(doc.analyses[0]).toMatchObject({ result: "NEGATIVAN", resultNote: "Sterilan.", isPositive: false, antibiograms: [] });
  });

  it("a positive result names the organisms and orders the antibiogram by the catalog", () => {
    const doc = buildResultDocument({
      ...base,
      analyses: [{
        name: "Urinokultura", result: "positive", comment: "Kontrola posle terapije.",
        isolates: [{ organismName: "Escherichia coli", colonyCount: ">10^5 CFU/ml", susceptibilities: [
          { antibioticName: "Stari lek", value: "S" }, { antibioticName: "Ciprofloksacin", value: "I" }, { antibioticName: "Ampicilin", value: "R" },
        ] }],
      }],
    });

    expect(doc.analyses[0]).toMatchObject({ result: "Escherichia coli >10^5 CFU/ml", isPositive: true, comment: "Kontrola posle terapije." });
    expect(doc.analyses[0].antibiograms[0].rows).toEqual([["Ampicilin", "R"], ["Ciprofloksacin", "I"], ["Stari lek", "S"]]);
  });

  it("a positive result without organisms says POZITIVAN", () => {
    const doc = buildResultDocument({ ...base, analyses: [{ name: "Bris", result: "positive", comment: null, isolates: [] }] });

    expect(doc.analyses[0].result).toBe("POZITIVAN");
  });
});

describe("printable text", () => {
  it("writes out characters the font cannot draw", () => {
    const noGreek = (cp: number) => cp < 0x370;

    expect(printableText("Streptococcus β haemolyticus", noGreek)).toBe("Streptococcus beta haemolyticus");
    expect(printableText("č ć š ž đ", noGreek)).toBe("č ć š ž đ");
  });
});
