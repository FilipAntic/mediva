import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient } from "@/server/services/patients";
import { createLabProtocol, getLabProtocol } from "@/server/services/lab/protocols";
import { markLabAnalysisDone, saveLabResult } from "@/server/services/lab/results";
import { getProtocolBook } from "@/server/services/lab/book";
import { listLabProtocols } from "@/server/services/lab/queries";
import { recordPayment } from "@/server/services/finance";
import { createFreeClinic, createFreeLab, ctxFor, expectAppError, patientInput } from "../helpers";

const DAY = "2026-12-18";
const NOW = new Date(`${DAY}T09:00:00Z`);
const RANGE = { from: DAY, to: DAY, location: "all" };

let lab: Awaited<ReturnType<typeof createFreeLab>>;
let patientId: string;
let urine: string;
beforeAll(async () => {
  lab = await createFreeLab();
  patientId = (await createPatient(lab.owner, patientInput())).id;
  const db = tenantDb(lab.tenantId);
  urine = (await db.labTestType.findFirstOrThrow({ where: { code: "URINOKULTURA" } })).id;
  await db.labTestType.update({ where: { id: urine }, data: { price: "900.00" } });
});

describe("a laboratory on Free", () => {
  it("can take a protocol from order to finished result", async () => {
    const { id } = await createLabProtocol(lab.owner, { patientId, testTypeIds: [urine] }, NOW);
    const [analysis] = (await getLabProtocol(lab.owner, id)).analyses;

    await saveLabResult(lab.owner, analysis.id, { result: "negative", comment: "Sterilan." });
    await markLabAnalysisDone(lab.owner, analysis.id);

    expect((await getLabProtocol(lab.owner, id)).status).toBe("completed");
  });

  it("sees no amounts or payment state, so nothing looks unpaid", async () => {
    await createLabProtocol(lab.owner, { patientId, testTypeIds: [urine] }, NOW);

    expect((await listLabProtocols(lab.owner, { date: DAY }, NOW)).billing).toBeNull();
    expect((await getProtocolBook(lab.owner, RANGE)).total).toBeNull();
  });

  it("cannot record a payment", async () => {
    await expectAppError(recordPayment(lab.owner, patientId, { amount: "900", method: "cash", paidAt: DAY }, NOW), "PLAN_LIMIT");
  });

  it("stops at 100 active patients", async () => {
    const full = await createFreeLab("Puna laboratorija");
    await tenantDb(full.tenantId).patient.createMany({
      data: Array.from({ length: 100 }, (_, i) => ({ tenantId: full.tenantId, patientNumber: 1000 + i, firstName: "P", lastName: `${i}`, searchName: `p ${i}` })),
    });

    const e = await expectAppError(createPatient(full.owner, patientInput()), "PLAN_LIMIT");

    expect(e.details).toMatchObject({ limit: "patients", max: 100 });
  });
});

describe("a laboratory on Pro", () => {
  it("also gets amounts and payments", async () => {
    const pro = await createFreeLab("Pro laboratorija");
    await prisma.subscription.update({ where: { tenantId: pro.tenantId }, data: { plan: "pro" } });

    const owner = await ctxFor(pro.ownerId, pro.tenantId);

    expect([...owner.modules].sort()).toEqual(["business", "documents", "finance", "laboratory"]);
    expect((await getProtocolBook(owner, RANGE)).total).toBe("0.00");
  });
});

describe("a dental clinic on Free", () => {
  it("does not get the laboratory module", async () => {
    const clinic = await createFreeClinic();

    expect(clinic.owner.modules.has("laboratory")).toBe(false);
    expect(clinic.owner.permissions.has("lab.read")).toBe(false);
  });
});
