import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient } from "@/server/services/patients";
import {
  addLabAnalysis, cancelLabAnalysis, cancelLabProtocol, createLabProtocol, getLabProtocol,
} from "@/server/services/lab/protocols";
import { markLabAnalysisDone, reopenLabAnalysis, saveLabResult } from "@/server/services/lab/results";
import { createTestClinic, createTestLab, expectAppError, patientInput, type TestLab } from "../helpers";

let L: TestLab;
let patientId: string;
let urine: string;
let throat: string;

async function testType(lab: TestLab, code: string, price: string | null, extra: { active?: boolean; kind?: "culture" | "covid_legacy" } = {}) {
  return (
    await tenantDb(lab.tenantId).labTestType.create({
      data: { tenantId: lab.tenantId, code, name: code, groupName: "Test", price, ...extra },
    })
  ).id;
}

const NOW = new Date("2026-12-11T09:30:00Z");
const newProtocol = (testTypeIds: string[], over: Record<string, unknown> = {}) =>
  createLabProtocol(L.receptionist, { patientId, testTypeIds, diagnosis: "N39.0", ...over }, NOW);

const positiveEcoli = {
  result: "positive",
  comment: "Bakterija izolovana u broju >10^5 CFU/ml.",
  isolates: [{ organismName: "Escherichia coli", colonyCount: ">10^5 CFU/ml", susceptibilities: [
    { antibioticName: "Ampicilin", value: "R" }, { antibioticName: "Ciprofloksacin", value: "I" }, { antibioticName: "Fosfomicin", value: "S" },
  ] }],
};

beforeAll(async () => {
  L = await createTestLab("Protokoli");
  patientId = (await createPatient(L.owner, patientInput({ firstName: "Milica" }))).id;
  urine = await testType(L, "URINOKULTURA", "900.00");
  throat = await testType(L, "RESPIRATORNI_BRIS:GRLO:BAK_MIK", "1100.00");
});

describe("creating a protocol", () => {
  it("gets the next number of its location and year and holds every ordered analysis", async () => {
    const first = await newProtocol([urine]);
    const second = await newProtocol([urine, throat]);

    expect(second.number).toBe(first.number + 1);
    expect(second.year).toBe(2026);
    expect(second.locationId).toBe(L.receptionist.locationId);
    const full = await getLabProtocol(L.technician, second.id);
    expect(full.analyses.map((a) => a.testType.code)).toEqual(["URINOKULTURA", "RESPIRATORNI_BRIS:GRLO:BAK_MIK"]);
    expect(full.status).toBe("open");
  });

  it("numbers the second location separately", async () => {
    const atBujanovac = await newProtocol([urine], { locationId: L.location2Id });

    expect(atBujanovac.number).toBe(1);
  });

  it("keeps the price of the moment of ordering when the price list changes later", async () => {
    const p = await newProtocol([urine]);
    await tenantDb(L.tenantId).labTestType.update({ where: { id: urine }, data: { price: "1000.00" } });

    const full = await getLabProtocol(L.owner, p.id);

    expect(full.analyses[0].price?.toString()).toBe("900");
    await tenantDb(L.tenantId).labTestType.update({ where: { id: urine }, data: { price: "900.00" } });
  });

  it("is recorded in the audit log with number and year, without patient data", async () => {
    const p = await newProtocol([urine]);

    const entry = await prisma.auditLog.findFirstOrThrow({ where: { tenantId: L.tenantId, action: "lab.protocol_created", entityId: p.id } });

    expect(entry.metadata).toEqual({ number: p.number, year: 2026, locationId: p.locationId, analyses: 1 });
  });

  it("rejects a protocol without analyses", async () => {
    const e = await expectAppError(newProtocol([]), "VALIDATION");

    expect(e.fieldErrors?.testTypeIds).toBeTruthy();
  });

  it("rejects inactive and archive-only test types", async () => {
    const inactive = await testType(L, "STARI", "100.00", { active: false });
    const covid = await testType(L, "COVID", null, { kind: "covid_legacy" });

    await expectAppError(newProtocol([inactive]), "VALIDATION");
    await expectAppError(newProtocol([covid]), "VALIDATION");
  });

  it("rejects an archived patient", async () => {
    const archived = (await createPatient(L.owner, patientInput({ firstName: "Arhiva" }))).id;
    await tenantDb(L.tenantId).patient.update({ where: { id: archived }, data: { archivedAt: NOW } });

    await expectAppError(createLabProtocol(L.receptionist, { patientId: archived, testTypeIds: [urine] }, NOW), "CONFLICT");
  });

  it("is not possible in a dental clinic", async () => {
    const dental = await createTestClinic("Nije lab");

    await expectAppError(createLabProtocol(dental.owner, { patientId, testTypeIds: [urine] }, NOW), "FORBIDDEN");
  });
});

describe("results", () => {
  it("saves a positive culture with its antibiogram", async () => {
    const p = await newProtocol([urine]);
    const [analysis] = (await getLabProtocol(L.owner, p.id)).analyses;

    await saveLabResult(L.technician, analysis.id, positiveEcoli);

    const [saved] = (await getLabProtocol(L.owner, p.id)).analyses;
    expect(saved.result).toBe("positive");
    expect(saved.isolates).toHaveLength(1);
    expect(saved.isolates[0].organismName).toBe("Escherichia coli");
    expect(saved.isolates[0].susceptibilities.map((s) => `${s.antibioticName}:${s.value}`)).toEqual(["Ampicilin:R", "Ciprofloksacin:I", "Fosfomicin:S"]);
  });

  it("saving again replaces the isolates instead of adding to them", async () => {
    const p = await newProtocol([urine]);
    const [analysis] = (await getLabProtocol(L.owner, p.id)).analyses;
    await saveLabResult(L.technician, analysis.id, positiveEcoli);

    await saveLabResult(L.technician, analysis.id, { result: "negative", comment: "Sterilan." });

    const [saved] = (await getLabProtocol(L.owner, p.id)).analyses;
    expect(saved.result).toBe("negative");
    expect(saved.isolates).toHaveLength(0);
  });

  it("rejects isolated organisms on a negative result", async () => {
    const p = await newProtocol([urine]);
    const [analysis] = (await getLabProtocol(L.owner, p.id)).analyses;

    await expectAppError(saveLabResult(L.technician, analysis.id, { ...positiveEcoli, result: "negative" }), "VALIDATION");
  });

  it("rejects the same antibiotic twice in one antibiogram", async () => {
    const p = await newProtocol([urine]);
    const [analysis] = (await getLabProtocol(L.owner, p.id)).analyses;
    const twice = { result: "positive", isolates: [{ organismName: "E. coli", susceptibilities: [
      { antibioticName: "Ampicilin", value: "R" }, { antibioticName: "Ampicilin", value: "S" },
    ] }] };

    await expectAppError(saveLabResult(L.technician, analysis.id, twice), "VALIDATION");
  });
});

describe("finishing analyses", () => {
  it("an analysis without a result cannot be finished", async () => {
    const p = await newProtocol([urine]);
    const [analysis] = (await getLabProtocol(L.owner, p.id)).analyses;

    await expectAppError(markLabAnalysisDone(L.technician, analysis.id, NOW), "VALIDATION");
  });

  it("the protocol is completed when every analysis is done, and open again when one is reopened", async () => {
    const p = await newProtocol([urine, throat]);
    const [a1, a2] = (await getLabProtocol(L.owner, p.id)).analyses;
    await saveLabResult(L.technician, a1.id, { result: "negative" });
    await saveLabResult(L.technician, a2.id, { result: "negative" });

    await markLabAnalysisDone(L.technician, a1.id, NOW);
    expect((await getLabProtocol(L.owner, p.id)).status).toBe("open");
    await markLabAnalysisDone(L.technician, a2.id, NOW);
    const completed = await getLabProtocol(L.owner, p.id);
    expect(completed.status).toBe("completed");
    expect(completed.completedAt).toEqual(NOW);

    await reopenLabAnalysis(L.technician, a2.id, NOW);
    const reopened = await getLabProtocol(L.owner, p.id);
    expect(reopened.status).toBe("open");
    expect(reopened.completedAt).toBeNull();
  });

  it("a finished result cannot be changed until it is reopened", async () => {
    const p = await newProtocol([urine]);
    const [analysis] = (await getLabProtocol(L.owner, p.id)).analyses;
    await saveLabResult(L.technician, analysis.id, { result: "negative" });
    await markLabAnalysisDone(L.technician, analysis.id, NOW);

    await expectAppError(saveLabResult(L.technician, analysis.id, positiveEcoli), "CONFLICT");
  });
});

describe("removing and cancelling", () => {
  it("removes an analysis without a result and completes the protocol if the rest is done", async () => {
    const p = await newProtocol([urine, throat]);
    const [a1, a2] = (await getLabProtocol(L.owner, p.id)).analyses;
    await saveLabResult(L.technician, a1.id, { result: "negative" });
    await markLabAnalysisDone(L.technician, a1.id, NOW);

    await cancelLabAnalysis(L.receptionist, a2.id, { reason: "Pacijent odustao" }, NOW);

    const full = await getLabProtocol(L.owner, p.id);
    expect(full.analyses.find((a) => a.id === a2.id)?.cancelledAt).toEqual(NOW);
    expect(full.status).toBe("completed");
  });

  it("does not remove an analysis that has a result", async () => {
    const p = await newProtocol([urine]);
    const [analysis] = (await getLabProtocol(L.owner, p.id)).analyses;
    await saveLabResult(L.technician, analysis.id, { result: "negative" });

    await expectAppError(cancelLabAnalysis(L.receptionist, analysis.id, {}, NOW), "CONFLICT");
  });

  it("a cancelled protocol keeps its number and cannot be changed", async () => {
    const p = await newProtocol([urine]);
    const [analysis] = (await getLabProtocol(L.owner, p.id)).analyses;

    await cancelLabProtocol(L.receptionist, p.id, { reason: "Pogrešan pacijent" }, NOW);

    const cancelled = await getLabProtocol(L.owner, p.id);
    expect(cancelled).toMatchObject({ status: "cancelled", cancelReason: "Pogrešan pacijent", number: p.number });
    await expectAppError(addLabAnalysis(L.receptionist, p.id, { testTypeId: throat }, NOW), "CONFLICT");
    await expectAppError(saveLabResult(L.technician, analysis.id, { result: "negative" }), "CONFLICT");
    expect((await newProtocol([urine])).number).toBe(p.number + 1);
  });

  it("cancelling needs a reason", async () => {
    const p = await newProtocol([urine]);

    await expectAppError(cancelLabProtocol(L.receptionist, p.id, { reason: "" }, NOW), "VALIDATION");
  });
});

describe("access", () => {
  it("another laboratory cannot see the protocol", async () => {
    const other = await createTestLab("Druga laboratorija");
    const p = await newProtocol([urine]);

    await expectAppError(getLabProtocol(other.owner, p.id), "NOT_FOUND");
  });

  it("adding an analysis to an open protocol records it", async () => {
    const p = await newProtocol([urine]);

    const added = await addLabAnalysis(L.receptionist, p.id, { testTypeId: throat }, NOW);

    expect(added.sortOrder).toBe(1);
    expect(await prisma.auditLog.count({ where: { tenantId: L.tenantId, action: "lab.analysis_added", entityId: p.id } })).toBe(1);
  });
});
