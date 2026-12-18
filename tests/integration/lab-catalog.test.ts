import { beforeAll, describe, expect, it } from "vitest";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient } from "@/server/services/patients";
import {
  addLabAntibiotic, addLabComment, addLabOrganism, getLabCatalog, saveLabTestType, setLabCatalogItemActive,
} from "@/server/services/lab/catalog";
import { createLabProtocol } from "@/server/services/lab/protocols";
import { BIOHEM_TEST_TYPES } from "@/lib/lab/biohem-catalog";
import { createTestClinic, createTestLab, expectAppError, patientInput, type TestLab } from "../helpers";

let L: TestLab;
beforeAll(async () => {
  L = await createTestLab("Šifarnici");
});

describe("a new laboratory's catalogs", () => {
  it("start with ready-made test types, organisms, antibiotics and comments", async () => {
    const catalog = await getLabCatalog(L.technician);

    expect(catalog.testTypes).toHaveLength(BIOHEM_TEST_TYPES.length);
    expect(catalog.organisms.some((o) => o.name === "Escherichia coli")).toBe(true);
    expect(catalog.antibiotics.find((a) => a.name === "Ampicilin")?.groupName).toBe("Penicilini");
    expect(catalog.comments.some((c) => c.text === "Sterilan.")).toBe(true);
  });

  it("start without any price: each laboratory enters its own", async () => {
    const lab = await createTestLab("Bez cena");

    const { testTypes } = await getLabCatalog(lab.owner);

    expect(testTypes.filter((t) => t.price !== null)).toEqual([]);
  });

  it("are empty in a dental clinic", async () => {
    const dental = await createTestClinic("Bez šifarnika");

    expect(await tenantDb(dental.tenantId).labTestType.count()).toBe(0);
  });
});

describe("editing catalogs", () => {
  it("the owner changes a price; new protocols use it", async () => {
    const urine = (await getLabCatalog(L.owner)).testTypes.find((t) => t.code === "URINOKULTURA")!;

    await saveLabTestType(L.owner, urine.id, { name: urine.name, groupName: urine.groupName, price: "950", active: "on" });

    const patientId = (await createPatient(L.owner, patientInput({ firstName: "Cena" }))).id;
    const p = await createLabProtocol(L.owner, { patientId, testTypeIds: [urine.id] });
    const [analysis] = await tenantDb(L.tenantId).labAnalysis.findMany({ where: { protocolId: p.id } });
    expect(analysis.price?.toString()).toBe("950");
  });

  it("adds a new test type, organism, antibiotic and comment", async () => {
    const test = await saveLabTestType(L.owner, null, { name: "Bris rane - test", groupName: "Piokultura", price: "700", active: "on" });
    await addLabOrganism(L.owner, { name: "Candida albicans" });
    await addLabAntibiotic(L.owner, { name: "Cefiderokol", groupName: "Cefalosporini" });
    await addLabComment(L.owner, { testTypeId: test.id, text: "Bez rasta." });

    const catalog = await getLabCatalog(L.owner);

    expect(catalog.testTypes.find((t) => t.id === test.id)?.code).toMatch(/^M:/);
    expect(catalog.organisms.some((o) => o.name === "Candida albicans")).toBe(true);
    expect(catalog.antibiotics.some((a) => a.name === "Cefiderokol")).toBe(true);
    expect(catalog.comments.some((c) => c.text === "Bez rasta." && c.testTypeId === test.id)).toBe(true);
  });

  it("rejects an organism that already exists", async () => {
    const e = await expectAppError(addLabOrganism(L.owner, { name: "Escherichia coli" }), "VALIDATION");

    expect(e.fieldErrors?.name).toBeTruthy();
  });

  it("a switched-off test type can no longer be ordered", async () => {
    const dmp = (await getLabCatalog(L.owner)).testTypes.find((t) => t.code === "DMP")!;
    await setLabCatalogItemActive(L.owner, dmp.id, { kind: "testType", active: "" });

    const patientId = (await createPatient(L.owner, patientInput({ firstName: "Iskljuceno" }))).id;

    await expectAppError(createLabProtocol(L.owner, { patientId, testTypeIds: [dmp.id] }), "VALIDATION");
  });

  it("a lab technician cannot change catalogs", async () => {
    await expectAppError(addLabOrganism(L.technician, { name: "Nova bakterija" }), "FORBIDDEN");
  });

  it("another laboratory's entry cannot be switched off", async () => {
    const other = await createTestLab("Tuđi šifarnik");
    const foreign = (await getLabCatalog(other.owner)).organisms[0];

    await expectAppError(setLabCatalogItemActive(L.owner, foreign.id, { kind: "organism", active: "" }), "NOT_FOUND");
  });
});
