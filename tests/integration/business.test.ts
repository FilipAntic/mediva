import { beforeAll, describe, expect, it } from "vitest";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient } from "@/server/services/patients";
import { recordPayment, setPaymentFiscalReceipt, voidPayment } from "@/server/services/finance";
import { recordTreatment, startVisit } from "@/server/services/clinical/visits";
import { listExpenses, recordExpense, voidExpense } from "@/server/services/business/expenses";
import { getBusinessReport } from "@/server/services/business/reports";
import { exportCsv } from "@/server/services/business/export";
import { setClinicModules } from "@/server/services/platform";
import { addDays, todayIn } from "@/lib/dates";
import { createTestClinic, ctxFor, expectAppError, patientInput, type TestClinic } from "../helpers";

const TZ = "Europe/Belgrade";
const DAY = 86_400_000;
let C: TestClinic;
let today: string;
let range: { from: string; to: string };
let ana: string;
let marko: string;

beforeAll(async () => {
  C = await createTestClinic("Poslovanje");
  today = todayIn(TZ);
  range = { from: addDays(today, -30), to: today };
  ana = (await createPatient(C.owner, patientInput({ firstName: "Ana", lastName: "Dužnica" }))).id;
  marko = (await createPatient(C.owner, patientInput({ firstName: "Marko", lastName: "Platiša" }))).id;
  // Ana: 10.000 of services 40 days ago (before the period), pays 3.000 now → 7.000 owed, >30 days old.
  const v1 = await startVisit(C.dentist, ana, { providerId: C.providerId }, new Date(Date.now() - 40 * DAY));
  await recordTreatment(C.dentist, v1.id, { description: "Krunica", price: "10000" }, new Date(Date.now() - 40 * DAY));
  await recordPayment(C.receptionist, ana, { amount: "3000", method: "cash", paidAt: today });
  // Marko: 4.500 of services this period, paid by card with a fiscal number; a voided payment is ignored.
  const v2 = await startVisit(C.dentist, marko, { providerId: C.provider2Id }, new Date(Date.now() - 2 * DAY));
  await recordTreatment(C.dentist, v2.id, { description: "Plomba", price: "4500" }, new Date(Date.now() - 2 * DAY));
  await recordPayment(C.receptionist, marko, { amount: "4.500,00", method: "card", paidAt: today, fiscalReceiptNo: "AB12CD34-AB12CD34-100" });
  const wrong = await recordPayment(C.receptionist, marko, { amount: "999", method: "cash", paidAt: today });
  await voidPayment(C.receptionist, wrong.id, { reason: "Greška" });
});

describe("expenses", () => {
  it("accountant records and voids expenses; reception cannot; future dates are rejected", async () => {
    const e = await recordExpense(C.accountant, { category: "lab", description: "Krunica — laboratorija", amount: "2.000,00", method: "transfer", paidOn: today, supplier: "Lab Dent" });
    await recordExpense(C.accountant, { category: "supplies", description: "Kompozit", amount: "1500", method: "card", paidOn: today });
    const wrong = await recordExpense(C.owner, { category: "rent", description: "Pogrešno", amount: "50000", method: "transfer", paidOn: today });
    await voidExpense(C.owner, wrong.id, { reason: "Duplikat" });
    await expectAppError(voidExpense(C.owner, wrong.id, { reason: "opet" }), "CONFLICT");
    await expectAppError(recordExpense(C.receptionist, { category: "other", description: "x", amount: "1", method: "cash", paidOn: today }), "FORBIDDEN");
    await expectAppError(recordExpense(C.accountant, { category: "other", description: "x", amount: "1", method: "cash", paidOn: addDays(today, 1) }), "VALIDATION");
    await expectAppError(recordExpense(C.accountant, { category: "other", description: "x", amount: "0", method: "cash", paidOn: today }), "VALIDATION");
    const list = await listExpenses(C.accountant, range);
    expect(list.map((x) => x.id)).toContain(e.id);
    expect(list).toHaveLength(3);
  });
});

describe("business report", () => {
  it("computes collected, invoiced, expenses, result and receivables exactly", async () => {
    const r = await getBusinessReport(C.owner, range);
    expect(r.totals).toMatchObject({
      collected: "7500.00",       // 3.000 + 4.500 (voided 999 excluded)
      invoiced: "4500.00",        // Ana's 10.000 was before the period
      expenses: "3500.00",        // 2.000 + 1.500 (voided rent excluded)
      result: "4000.00",
      receivable: "7000.00",
      debtors: 1,
    });
    expect(r.aging).toEqual({ d30: "0.00", d90: "7000.00", older: "0.00" });
    expect(r.byMethod).toEqual([{ key: "card", amount: "4500.00" }, { key: "cash", amount: "3000.00" }]);
    expect(r.byProcedure[0]).toMatchObject({ label: "Plomba", amount: "4500.00", count: 1 });
    expect(r.byCategory.map((c) => c.key)).toEqual(["lab", "supplies"]);
  });

  it("flags cash/card payments without a fiscal receipt number until one is recorded", async () => {
    const r = await getBusinessReport(C.accountant, range);
    expect(r.missingFiscal.count).toBe(1);
    expect(r.missingFiscal.items[0].patient).toContain("Dužnica");
    await setPaymentFiscalReceipt(C.receptionist, r.missingFiscal.items[0].id, { fiscalReceiptNo: "XY-1" });
    expect((await getBusinessReport(C.accountant, range)).missingFiscal.count).toBe(0);
    const log = await tenantDb(C.tenantId).auditLog.findFirst({ where: { action: "payment.fiscal_recorded" } });
    expect(log).toBeTruthy();
    await expectAppError(setPaymentFiscalReceipt(C.accountant, r.missingFiscal.items[0].id, { fiscalReceiptNo: "" }), "VALIDATION");
  });

  it("is limited to roles with report access and to the business module", async () => {
    await expectAppError(getBusinessReport(C.receptionist, range), "FORBIDDEN");
    await expectAppError(getBusinessReport(C.dentist, range), "FORBIDDEN");
    await setClinicModules(C.owner, ["clinical", "documents", "finance", "followup"]); // business off
    const acc = await ctxFor(C.accountant.userId, C.tenantId);
    await expectAppError(getBusinessReport(acc, range), "FORBIDDEN");
    await expectAppError(recordExpense(acc, { category: "other", description: "x", amount: "1", method: "cash", paidOn: today }), "FORBIDDEN");
    expect(acc.permissions.has("finance.read")).toBe(true); // patient finance itself stays
    // Business requires finance: finance off → business off too.
    await setClinicModules(await ctxFor(C.owner.userId, C.tenantId), ["clinical", "documents", "followup", "business"]);
    expect((await ctxFor(C.accountant.userId, C.tenantId)).modules.has("business")).toBe(false);
    await setClinicModules(await ctxFor(C.owner.userId, C.tenantId), ["clinical", "documents", "finance", "followup", "business"]);
  });

  it("reports never mix clinics", async () => {
    const other = await createTestClinic("Druga");
    const r = await getBusinessReport(other.owner, range);
    expect(r.totals).toMatchObject({ collected: "0.00", invoiced: "0.00", expenses: "0.00", receivable: "0.00" });
  });
});

describe("CSV export", () => {
  it("is Excel-friendly, neutralizes formulas and is audited", async () => {
    await recordExpense(C.accountant, { category: "other", description: "=HYPERLINK(\"x\")", amount: "10,50", method: "cash", paidOn: today });
    const { body, filename } = await exportCsv(C.accountant, "expenses", range);
    expect(body.startsWith("﻿")).toBe(true);
    expect(filename).toMatch(/^mediva-troskovi-/);
    expect(body).toContain(";10,50;");
    expect(body).toContain(";2000,00;");
    expect(body).toContain(`"'=HYPERLINK(""x"")"`);
    expect(body).not.toContain("Pogrešno"); // voided
    const pay = await exportCsv(C.accountant, "payments", range);
    expect(pay.body).toContain(";Platiša Marko;");
    expect(pay.body).toContain("AB12CD34-AB12CD34-100");
    expect(await tenantDb(C.tenantId).auditLog.count({ where: { action: "report.exported" } })).toBe(2);
    await expectAppError(exportCsv(C.receptionist, "payments", range), "FORBIDDEN");
  });
});
