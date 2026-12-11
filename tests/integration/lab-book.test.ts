import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient } from "@/server/services/patients";
import { cancelLabProtocol, createLabProtocol, getLabProtocol } from "@/server/services/lab/protocols";
import { saveLabResult } from "@/server/services/lab/results";
import { countLabAnalysesByType, exportProtocolBookCsv, getAnalysesByPatient, getProtocolBook } from "@/server/services/lab/book";
import { createTestLab, expectAppError, patientInput, type TestLab } from "../helpers";

let L: TestLab;
let urine: string;
let stool: string;
const DAY = "2026-12-11";
const AT = new Date(`${DAY}T09:00:00Z`);
const range = { from: DAY, to: DAY, location: "all" };

beforeAll(async () => {
  L = await createTestLab("Knjiga");
  const db = tenantDb(L.tenantId);
  urine = (await db.labTestType.findFirstOrThrow({ where: { code: "URINOKULTURA" } })).id;
  stool = (await db.labTestType.findFirstOrThrow({ where: { code: "STOLICA:KORP_KULTURA" } })).id;
  const ana = (await createPatient(L.owner, patientInput({ firstName: "Ana", lastName: "Knjiga" }))).id;
  const p1 = await createLabProtocol(L.receptionist, { patientId: ana, testTypeIds: [urine, stool] }, AT);
  const p2 = await createLabProtocol(L.receptionist, { patientId: ana, testTypeIds: [urine] }, AT);
  await createLabProtocol(L.receptionist, { patientId: ana, testTypeIds: [stool] }, AT);
  await createLabProtocol(L.receptionist, { patientId: ana, testTypeIds: [urine], locationId: L.location2Id }, AT);
  await cancelLabProtocol(L.receptionist, p2.id, { reason: "Pogrešan pacijent" }, AT);
  const [urineAnalysis] = (await getLabProtocol(L.owner, p1.id)).analyses;
  await saveLabResult(L.technician, urineAnalysis.id, { result: "positive", isolates: [{ organismName: "Escherichia coli", colonyCount: ">10^5 CFU/ml" }] });
});

describe("protocol book", () => {
  it("lists every protocol in number order, the cancelled one included", async () => {
    const book = await getProtocolBook(L.owner, range);

    const presevo = book.rows.filter((r) => r.location === "Preševo");
    expect(presevo.map((r) => r.number)).toEqual(["000001", "000002", "000003"]);
    expect(presevo[1]).toMatchObject({ cancelled: true, cancelReason: "Pogrešan pacijent" });
  });

  it("reports each sequence as continuous, with the cancelled count", async () => {
    const book = await getProtocolBook(L.owner, range);

    expect(book.sequences).toContainEqual({ locationName: "Preševo", year: 2026, count: 3, cancelled: 1, first: 1, last: 3, gaps: [] });
    expect(book.sequences).toContainEqual({ locationName: "Bujanovac", year: 2026, count: 1, cancelled: 0, first: 1, last: 1, gaps: [] });
  });

  it("shows a gap left by imported data", async () => {
    const patientId = (await createPatient(L.owner, patientInput({ firstName: "Uvoz" }))).id;
    await prisma.labProtocol.create({ data: { tenantId: L.tenantId, locationId: L.location2Id, patientId, year: 2026, number: 5, createdAt: AT } });

    const book = await getProtocolBook(L.owner, { ...range, location: L.location2Id });

    expect(book.sequences[0].gaps).toEqual([2, 3, 4]);
  });

  it("shows results in words, and prices without cancelled protocols", async () => {
    const book = await getProtocolBook(L.owner, { ...range, location: L.locationId });

    expect(book.rows[0].analyses.map((a) => a.result)).toEqual(["Escherichia coli >10^5 CFU/ml", "u radu"]);
    expect(book.total).toBe("2900.00");
  });

  it("rejects a period that ends before it starts", async () => {
    await expectAppError(getProtocolBook(L.owner, { from: DAY, to: "2026-12-01", location: "all" }), "VALIDATION");
  });
});

describe("analyses by kind", () => {
  it("counts analyses of protocols that were not cancelled", async () => {
    const counts = await countLabAnalysesByType(L.owner, { ...range, location: L.locationId });

    expect(counts.map((c) => [c.name, c.count])).toEqual([["Stolica - Koprokultura", 2], ["Urinokultura", 1]]);
  });
});

describe("analyses by patient", () => {
  it("groups each patient's protocols of the period, without cancelled ones", async () => {
    const { patients } = await getAnalysesByPatient(L.owner, { ...range, location: L.locationId });

    expect(patients).toHaveLength(1);
    expect(patients[0].patient).toBe("Knjiga Ana");
    expect(patients[0].protocols.map((p) => [p.number, p.analyses.map((a) => a.name)])).toEqual([
      ["000001", ["Urinokultura", "Stolica - Koprokultura"]],
      ["000003", ["Stolica - Koprokultura"]],
    ]);
  });
});

describe("CSV export", () => {
  it("has one line per analysis and is recorded in the audit log", async () => {
    const { body, filename } = await exportProtocolBookCsv(L.owner, { ...range, location: L.locationId });

    const lines = body.trim().split("\r\n");
    expect(lines).toHaveLength(1 + 4);
    expect(lines[0]).toContain("Br. protokola;Godina;Lokacija");
    expect(body).toContain("STORNIRAN: Pogrešan pacijent");
    expect(filename).toBe(`knjiga-protokola-${DAY}-${DAY}.csv`);
    expect(await prisma.auditLog.count({ where: { tenantId: L.tenantId, action: "report.exported" } })).toBe(1);
  });
});
