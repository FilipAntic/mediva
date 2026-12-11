import { beforeAll, describe, expect, it } from "vitest";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient } from "@/server/services/patients";
import { getPatientFinance, recordPayment, voidPayment } from "@/server/services/finance";
import { getBusinessReport } from "@/server/services/business/reports";
import { cancelLabAnalysis, cancelLabProtocol, createLabProtocol, getLabProtocol } from "@/server/services/lab/protocols";
import { getLabProtocolBilling } from "@/server/services/lab/charges";
import { listLabProtocols } from "@/server/services/lab/queries";
import { createTestLab, expectAppError, patientInput, type TestLab } from "../helpers";

let L: TestLab;
let urine: string;
let stool: string;
const TODAY = "2026-12-11";
const NOW = new Date(`${TODAY}T09:00:00Z`);

const newPatient = async (firstName: string) => (await createPatient(L.owner, patientInput({ firstName }))).id;
const pay = (patientId: string, labProtocolId: string, amount: string) =>
  recordPayment(L.receptionist, patientId, { amount, method: "cash", paidAt: TODAY, labProtocolId }, NOW);

beforeAll(async () => {
  L = await createTestLab("Naplata");
  const db = tenantDb(L.tenantId);
  urine = (await db.labTestType.findFirstOrThrow({ where: { code: "URINOKULTURA" } })).id; // 900
  stool = (await db.labTestType.findFirstOrThrow({ where: { code: "STOLICA:KORP_KULTURA" } })).id; // 1000
});

describe("paying for a protocol", () => {
  it("the protocol is charged the sum of its analyses and shows what is left", async () => {
    const patientId = await newPatient("Dug");
    const p = await createLabProtocol(L.receptionist, { patientId, testTypeIds: [urine, stool] }, NOW);

    await pay(patientId, p.id, "1000");

    const billing = await getLabProtocolBilling(L.receptionist, p.id);
    expect(billing.chargePara).toBe(BigInt(190_000));
    expect(billing.paidPara).toBe(BigInt(100_000));
    expect(billing.duePara).toBe(BigInt(90_000));
  });

  it("a voided payment no longer counts", async () => {
    const patientId = await newPatient("Storno uplate");
    const p = await createLabProtocol(L.receptionist, { patientId, testTypeIds: [urine] }, NOW);
    const payment = await pay(patientId, p.id, "900");

    await voidPayment(L.receptionist, payment.id, { reason: "Greška" }, NOW);

    expect((await getLabProtocolBilling(L.receptionist, p.id)).duePara).toBe(BigInt(90_000));
  });

  it("a removed analysis and a cancelled protocol are not charged", async () => {
    const patientId = await newPatient("Bez naplate");
    const p = await createLabProtocol(L.receptionist, { patientId, testTypeIds: [urine, stool] }, NOW);
    const [, stoolAnalysis] = (await getLabProtocol(L.owner, p.id)).analyses;

    await cancelLabAnalysis(L.receptionist, stoolAnalysis.id, {}, NOW);
    expect((await getLabProtocolBilling(L.receptionist, p.id)).chargePara).toBe(BigInt(90_000));

    await cancelLabProtocol(L.receptionist, p.id, { reason: "Odustao" }, NOW);
    expect((await getLabProtocolBilling(L.receptionist, p.id)).chargePara).toBe(BigInt(0));
  });

  it("a payment cannot be linked to another patient's protocol", async () => {
    const owner = await newPatient("Vlasnik protokola");
    const other = await newPatient("Drugi");
    const p = await createLabProtocol(L.receptionist, { patientId: owner, testTypeIds: [urine] }, NOW);

    const e = await expectAppError(pay(other, p.id, "900"), "VALIDATION");

    expect(e.fieldErrors?.labProtocolId).toBeTruthy();
  });

  it("a payment cannot be linked to a cancelled protocol", async () => {
    const patientId = await newPatient("Otkazan");
    const p = await createLabProtocol(L.receptionist, { patientId, testTypeIds: [urine] }, NOW);
    await cancelLabProtocol(L.receptionist, p.id, { reason: "Greška" }, NOW);

    await expectAppError(pay(patientId, p.id, "900"), "CONFLICT");
  });
});

describe("the patient's balance and the business report", () => {
  it("protocols are part of the patient's balance", async () => {
    const patientId = await newPatient("Saldo");
    const p = await createLabProtocol(L.receptionist, { patientId, testTypeIds: [urine, stool] }, NOW);
    await pay(patientId, p.id, "500");

    const finance = await getPatientFinance(L.owner, patientId);

    expect(finance.totals.charged).toBe("1900.00");
    expect(finance.totals.balance).toBe("1400.00");
    expect(finance.labCharges).toHaveLength(1);
  });

  it("unpaid protocols are receivables", async () => {
    const before = await getBusinessReport(L.owner, { from: TODAY, to: TODAY }, NOW);
    const patientId = await newPatient("Potraživanje");
    await createLabProtocol(L.receptionist, { patientId, testTypeIds: [urine] }, NOW);

    const after = await getBusinessReport(L.owner, { from: TODAY, to: TODAY }, NOW);

    expect(Number(after.totals.receivable) - Number(before.totals.receivable)).toBe(900);
  });

  it("the protocol list shows what is due, only to users who see finances", async () => {
    const patientId = await newPatient("Lista naplate");
    await createLabProtocol(L.receptionist, { patientId, testTypeIds: [urine] }, NOW);

    const list = await listLabProtocols(L.receptionist, { date: TODAY }, NOW);

    expect([...list.billing!.values()].some((b) => b.duePara === BigInt(90_000))).toBe(true);
  });
});
