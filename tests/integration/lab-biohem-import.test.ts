import { beforeAll, describe, expect, it } from "vitest";
import { tenantDb } from "@/server/db/tenant-db";
import { importBiohem } from "@/server/services/lab/biohem-import";
import { createLabProtocol } from "@/server/services/lab/protocols";
import { getLabProtocolBilling } from "@/server/services/lab/charges";
import { createPatient } from "@/server/services/patients";
import { biohemExportSchema, type BiohemExport } from "@/lib/lab/biohem-import";
import { createTestLab, setTestPrice, patientInput, type TestLab } from "../helpers";

let L: TestLab;

/** A small synthetic Biohem export (fictional people). */
function sampleExport(): BiohemExport {
  return biohemExportSchema.parse({
    exportedAt: "2027-01-15T10:00:00.000Z",
    properties: { "prop-p": "PRESEVO", "prop-b": "BUJANOVAC" },
    protocolCounters: { "prop-p": { "2026": 41 } },
    users: [
      {
        id: "u1", userId: "000501", firstname: "ana", lastname: "PRIMER", gender: "FEMALE", createdByProperty: "prop-p",
        protocols: [
          {
            id: "p1", protocolId: "000038", createdAt: "2026-11-03T08:00:00.000Z", createdByProperty: "prop-p", diagnosis: "N39.0",
            analysis: [
              { id: "a1", generalType: "SWAB", type: "URINOKULTURA", result: "POSITIVE", price: 900, doneResult: true, dateOfIssue: "2026-11-05T09:00:00.000Z",
                bacterias: [{ name: "Escherichia coli", value: ">10^5 CFU/ml", antibiotics: { Ampicilin: "R", Fosfomicin: "S" } }] },
              { id: "a2", generalType: "SWAB", type: "STOLICA", subType: "KORP_KULTURA", result: "NEGATIVE", price: 1000, doneResult: true },
            ],
          },
          { id: "p2", protocolId: "000039", createdAt: "2026-11-04T08:00:00.000Z", createdByProperty: "prop-p",
            analysis: [{ id: "a3", generalType: "SWAB", type: "URINOKULTURA", deleted: true, price: 900 }] },
        ],
      },
      {
        id: "u2", userId: "000502", firstname: "petar", lastname: "uzorak", createdByProperty: "prop-b",
        protocols: [
          { id: "p3", protocolId: "000007", createdAt: "2026-06-01T08:00:00.000Z",
            analysis: [{ id: "c1", generalType: "COVID", type: "PCR", result: "NEGATIVE", method: "RT-PCR" }, { id: "a4", type: "NOVI_TIP", result: "NEGATIVE" }] },
          { id: "p4", createdAt: "2026-06-02T08:00:00.000Z", analysis: [] },
        ],
      },
    ],
  });
}

beforeAll(async () => {
  L = await createTestLab("Uvoz");
});

const run = (apply: boolean) =>
  importBiohem({ tenantId: L.tenantId, data: sampleExport(), locationsByLab: { PRESEVO: L.locationId, BUJANOVAC: L.location2Id }, timezone: "Europe/Belgrade", apply });

describe("importing Biohem", () => {
  it("a dry run reports what would happen and writes nothing", async () => {
    const report = await run(false);

    expect(report).toMatchObject({
      applied: false,
      patients: { created: 2 },
      protocols: { created: 3, withoutNumber: 1, cancelled: 1 },
      analyses: { created: 5, cancelled: 1, covid: 1 },
      testTypesCreated: 2,
    });
    expect(await tenantDb(L.tenantId).labProtocol.count()).toBe(0);
    expect(await tenantDb(L.tenantId).patient.count()).toBe(0);
  });

  it("imports patients with their numbers, protocols with results and antibiograms", async () => {
    await run(true);
    const db = tenantDb(L.tenantId);

    const ana = await db.patient.findFirstOrThrow({ where: { patientNumber: 501 } });
    expect(ana).toMatchObject({ firstName: "Ana", lastName: "Primer", sex: "female" });
    const p1 = await db.labProtocol.findFirstOrThrow({
      where: { legacyId: "users/u1/protocols/p1" },
      include: { analyses: { orderBy: { sortOrder: "asc" }, include: { isolates: { include: { susceptibilities: true } } } } },
    });
    expect(p1).toMatchObject({ number: 38, year: 2026, locationId: L.locationId, status: "completed", diagnosis: "N39.0" });
    expect(p1.analyses[0].isolates[0].susceptibilities.map((s) => `${s.antibioticName}:${s.value}`).sort()).toEqual(["Ampicilin:R", "Fosfomicin:S"]);
    expect((await getLabProtocolBilling(L.owner, p1.id)).chargePara).toBe(BigInt(190_000));
  });

  it("fills in Biohem's prices, but keeps a price already entered in Mediva", async () => {
    const lab = await createTestLab("Uvoz cene");
    const db = tenantDb(lab.tenantId);
    await setTestPrice(lab, "URINOKULTURA", "950.00");

    await importBiohem({ tenantId: lab.tenantId, data: sampleExport(), locationsByLab: { PRESEVO: lab.locationId, BUJANOVAC: lab.location2Id }, timezone: "Europe/Belgrade", apply: true });

    const priceOf = async (code: string) => (await db.labTestType.findFirstOrThrow({ where: { code } })).price?.toString();
    expect(await priceOf("URINOKULTURA")).toBe("950");
    expect(await priceOf("DMP")).toBe("1800");
  });

  it("keeps a protocol whose analyses were all deleted, as cancelled", async () => {
    const p2 = await tenantDb(L.tenantId).labProtocol.findFirstOrThrow({ where: { legacyId: "users/u1/protocols/p2" } });

    expect(p2.status).toBe("cancelled");
  });

  it("keeps COVID tests and unknown test kinds as switched-off catalog entries", async () => {
    const db = tenantDb(L.tenantId);

    expect(await db.labTestType.findFirstOrThrow({ where: { code: "COVID:PCR" } })).toMatchObject({ kind: "covid_legacy", active: false });
    expect(await db.labTestType.findFirstOrThrow({ where: { code: "NOVI_TIP" } })).toMatchObject({ kind: "culture", active: false });
  });

  it("running it again changes nothing", async () => {
    const report = await run(true);

    expect(report.patients).toMatchObject({ created: 0, alreadyThere: 2 });
    expect(report.protocols).toMatchObject({ created: 0, alreadyThere: 3 });
  });

  it("new protocols continue after Biohem's numbers; new patients after its evidencioni brojevi", async () => {
    const patientId = (await createPatient(L.owner, patientInput({ firstName: "Posle" }))).id;
    const urine = (await tenantDb(L.tenantId).labTestType.findFirstOrThrow({ where: { code: "URINOKULTURA" } })).id;

    const atPresevo = await createLabProtocol(L.owner, { patientId, testTypeIds: [urine] }, new Date("2026-12-11T09:00:00Z"));
    const atBujanovac = await createLabProtocol(L.owner, { patientId, testTypeIds: [urine], locationId: L.location2Id }, new Date("2026-12-11T09:00:00Z"));

    expect(atPresevo.number).toBe(41);
    expect(atBujanovac.number).toBe(8);
    expect((await tenantDb(L.tenantId).patient.findUniqueOrThrow({ where: { id: patientId } })).patientNumber).toBe(503);
  });

  it("skips a protocol whose number is already taken in Mediva", async () => {
    const other = await createTestLab("Uvoz sudar");
    const patientId = (await createPatient(other.owner, patientInput({ firstName: "Zauzet" }))).id;
    await tenantDb(other.tenantId).labProtocol.create({ data: { tenantId: other.tenantId, locationId: other.locationId, patientId, year: 2026, number: 38 } });

    const report = await importBiohem({ tenantId: other.tenantId, data: sampleExport(), locationsByLab: { PRESEVO: other.locationId, BUJANOVAC: other.location2Id }, timezone: "Europe/Belgrade", apply: true });

    expect(report.protocols.numberTaken).toBe(1);
  });
});
