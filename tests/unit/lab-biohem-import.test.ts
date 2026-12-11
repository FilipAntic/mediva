import { describe, expect, it } from "vitest";
import { biohemExportSchema, mapAnalysis, mapPatient, mapProtocol, titleCase } from "@/lib/lab/biohem-import";

const EXPORTED = new Date("2027-01-15T10:00:00Z");
const user = (over: Record<string, unknown> = {}) =>
  biohemExportSchema.parse({ exportedAt: EXPORTED.toISOString(), properties: {}, users: [{ id: "u1", ...over }] }).users[0];

describe("patients from Biohem", () => {
  it("keeps the evidencioni broj and writes names properly", () => {
    const p = mapPatient(user({ userId: "004512", firstname: "MILICA", lastname: "stanković-perić", gender: "FEMALE" }));

    expect(p).toMatchObject({ legacyId: "users/u1", patientNumber: 4512, firstName: "Milica", lastName: "Stanković-Perić", sex: "female" });
  });

  it("drops an invalid JMBG but reports it", () => {
    const p = mapPatient(user({ jmbg: "1234" }));

    expect(p).toMatchObject({ nationalId: null, invalidNationalId: true });
  });

  it("archives deleted patients instead of dropping them", () => {
    expect(mapPatient(user({ deleted: true })).archived).toBe(true);
  });

  it("names a patient without a name 'Nepoznato'", () => {
    expect(mapPatient(user({})).firstName).toBe("Nepoznato");
  });
});

describe("analyses from Biohem", () => {
  it("maps a positive swab with its antibiogram, ignoring values that are not R/I/S", () => {
    const a = mapAnalysis({
      id: "a1", generalType: "SWAB", type: "RESPIRATORNI_BRIS", subType: "GRLO", culture: "BAK", result: "POSITIVE", price: 650, doneResult: true,
      dateOfIssue: "2026-03-02T10:00:00.000Z",
      bacterias: [{ name: "Streptococcus pyogenes", value: "obilno", antibiotics: { Ampicilin: "S", Eritromicin: "R", Losa: "X" } }],
    }, "x/analysis/a1", EXPORTED);

    expect(a).toMatchObject({ testCode: "RESPIRATORNI_BRIS:GRLO:BAK", kind: "culture", price: "650.00", result: "positive", done: true, cancelled: false });
    expect(a.isolates[0].susceptibilities).toEqual([{ antibioticName: "Ampicilin", value: "S" }, { antibioticName: "Eritromicin", value: "R" }]);
    expect(a.resultIssuedAt).toEqual(new Date("2026-03-02T10:00:00.000Z"));
  });

  it("a negative result keeps no organisms", () => {
    const a = mapAnalysis({ id: "a2", type: "URINOKULTURA", result: "NEGATIVE", bacterias: [{ name: "E. coli" }] }, "x", EXPORTED);

    expect(a).toMatchObject({ testCode: "URINOKULTURA", result: "negative", isolates: [], done: false, resultIssuedAt: null });
  });

  it("a deleted analysis is kept as cancelled", () => {
    expect(mapAnalysis({ id: "a3", type: "URINOKULTURA", deleted: true }, "x", EXPORTED).cancelled).toBe(true);
  });

  it("a COVID test becomes read-only history with its method", () => {
    const a = mapAnalysis({ id: "c1", generalType: "COVID", type: "PCR", result: "NEGATIVE", method: "RT-PCR", referenceValues: "neg" }, "x", EXPORTED);

    expect(a).toMatchObject({ testCode: "COVID:PCR", kind: "covid_legacy", done: true, legacyData: { type: "PCR", method: "RT-PCR", referenceValues: "neg" } });
  });
});

describe("protocols from Biohem", () => {
  it("takes the number, the lab and the year in Belgrade time", () => {
    const u = user({ createdByProperty: "prop-b", protocols: [{ id: "p1", protocolId: "000184", createdAt: "2025-12-31T23:30:00.000Z", createdByProperty: "prop-a", pregnant: true, analysis: [] }] });

    const p = mapProtocol(u, u.protocols[0], { "prop-a": "PRESEVO", "prop-b": "BUJANOVAC" }, { exportedAt: EXPORTED, timezone: "Europe/Belgrade" });

    expect(p).toMatchObject({ legacyId: "users/u1/protocols/p1", number: 184, lab: "PRESEVO", year: 2026, isPregnant: true });
  });

  it("falls back to the patient's lab", () => {
    const u = user({ createdByProperty: "prop-b", protocols: [{ id: "p1", protocolId: "7", analysis: [] }] });

    expect(mapProtocol(u, u.protocols[0], { "prop-b": "BUJANOVAC" }, { exportedAt: EXPORTED, timezone: "Europe/Belgrade" }).lab).toBe("BUJANOVAC");
  });
});

describe("names", () => {
  it("title-cases Serbian names", () => {
    expect(titleCase("  ĐORĐE  šćepanović ")).toBe("Đorđe  Šćepanović");
  });
});
