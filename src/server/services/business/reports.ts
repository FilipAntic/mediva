import type { ExpenseCategory, PaymentMethod } from "@prisma/client";
import { tenantDb } from "../../db/tenant-db";
import { assertPermission, can, type TenantContext } from "../../auth/context";
import { parseInput } from "../../validate";
import { reportRangeSchema } from "@/lib/validation";
import { dayRangeUtc, utcToZoned } from "@/lib/dates";
import { fromPara, toPara } from "@/lib/money";
import { labCharges, type LabCharge } from "../lab/charges";

/**
 * Business report for a period (cash basis): what was collected, what was invoiced (performed services),
 * expenses and the result, plus receivables (all-time balances) and payments still missing a fiscal receipt.
 * All amounts are exact (integer para) and returned as decimal strings.
 */
const DAY_MS = 86_400_000;

interface PatientCharges {
  patientId: string;
  totalPara: bigint;
  lastChargedAt: Date | null;
}

/** Everything a patient was charged: performed treatments plus laboratory protocols. */
function mergeCharges(
  treatments: { patientId: string; _sum: { price: unknown }; _max: { performedAt: Date | null } }[],
  lab: readonly LabCharge[],
): PatientCharges[] {
  const byPatient = new Map<string, PatientCharges>();
  const add = (patientId: string, amountPara: bigint, at: Date | null) => {
    const current = byPatient.get(patientId) ?? { patientId, totalPara: BigInt(0), lastChargedAt: null };
    const later = !current.lastChargedAt || (at && at > current.lastChargedAt) ? at : current.lastChargedAt;
    byPatient.set(patientId, { patientId, totalPara: current.totalPara + amountPara, lastChargedAt: later });
  };
  for (const t of treatments) add(t.patientId, toPara(t._sum.price as string | null), t._max.performedAt);
  for (const c of lab) add(c.patientId, c.amountPara, c.createdAt);
  return [...byPatient.values()];
}
const dateOnly = (d: string) => new Date(`${d}T00:00:00Z`);
const sum = <K extends string>(m: Map<K, bigint>, k: K, v: bigint) => m.set(k, (m.get(k) ?? BigInt(0)) + v);
const rows = <K extends string>(m: Map<K, bigint>) =>
  [...m.entries()].sort((a, b) => (b[1] > a[1] ? 1 : b[1] < a[1] ? -1 : 0)).map(([key, v]) => ({ key, amount: fromPara(v) }));

export async function getBusinessReport(ctx: TenantContext, raw: unknown, now = new Date()) {
  assertPermission(ctx, "reports.read");
  const q = parseInput(reportRangeSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const tz = ctx.timezone;
  const start = dayRangeUtc(q.from, tz).start;
  const end = dayRangeUtc(q.to, tz).end;
  const loc = q.locationId ?? undefined;

  const [payments, treatments, expenses, locations, providers, procedures] = await Promise.all([
    db.payment.findMany({
      where: { voidedAt: null, paidAt: { gte: start, lt: end }, locationId: loc },
      select: { id: true, amount: true, method: true, paidAt: true, locationId: true, fiscalReceiptNo: true, patientId: true },
    }),
    db.treatment.findMany({
      where: { voidedAt: null, performedAt: { gte: start, lt: end }, ...(loc ? { visit: { locationId: loc } } : {}) },
      select: { price: true, providerId: true, procedureId: true, description: true },
    }),
    db.expense.findMany({
      where: { voidedAt: null, paidOn: { gte: dateOnly(q.from), lte: dateOnly(q.to) }, ...(loc ? { OR: [{ locationId: loc }, { locationId: null }] } : {}) },
      select: { amount: true, category: true },
    }),
    db.location.findMany({ select: { id: true, name: true } }),
    db.provider.findMany({ select: { id: true, displayName: true } }),
    db.procedure.findMany({ select: { id: true, name: true } }),
  ]);

  // Collected (payments)
  let collected = BigInt(0);
  const byMethod = new Map<PaymentMethod, bigint>();
  const byLocation = new Map<string, bigint>();
  const byDay = new Map<string, bigint>();
  const missingFiscal: typeof payments = [];
  for (const p of payments) {
    const v = toPara(p.amount);
    collected += v;
    sum(byMethod, p.method, v);
    sum(byLocation, p.locationId, v);
    sum(byDay, utcToZoned(p.paidAt, tz).date, v);
    if (!p.fiscalReceiptNo && (p.method === "cash" || p.method === "card")) missingFiscal.push(p);
  }

  const procNameEarly = new Map(procedures.map((p) => [p.id, p.name]));
  // Invoiced (performed services)
  let invoiced = BigInt(0);
  const byProvider = new Map<string, bigint>();
  const byProcedure = new Map<string, bigint>();
  const procedureCount = new Map<string, number>();
  for (const t of treatments) {
    const v = toPara(t.price);
    invoiced += v;
    sum(byProvider, t.providerId, v);
    // Group by service name: a catalog procedure and free text with the same name are the same service.
    const key = (t.procedureId ? (procNameEarly.get(t.procedureId) ?? t.description) : t.description).trim();
    sum(byProcedure, key, v);
    procedureCount.set(key, (procedureCount.get(key) ?? 0) + 1);
  }

  // Expenses
  let spent = BigInt(0);
  const byCategory = new Map<ExpenseCategory, bigint>();
  for (const e of expenses) {
    const v = toPara(e.amount);
    spent += v;
    sum(byCategory, e.category, v);
  }

  // Receivables: all-time balance per patient (location-independent: a patient's debt belongs to the clinic)
  const [treatmentCharges, lab, paid] = await Promise.all([
    db.treatment.groupBy({ by: ["patientId"], where: { voidedAt: null }, _sum: { price: true }, _max: { performedAt: true } }),
    labCharges(db),
    db.payment.groupBy({ by: ["patientId"], where: { voidedAt: null }, _sum: { amount: true } }),
  ]);
  const paidBy = new Map(paid.map((p) => [p.patientId, toPara(p._sum.amount)]));
  const charges = mergeCharges(treatmentCharges, lab);
  const aging = { d30: BigInt(0), d90: BigInt(0), older: BigInt(0) };
  let receivable = BigInt(0);
  let debtors = 0;
  for (const c of charges) {
    const bal = c.totalPara - (paidBy.get(c.patientId) ?? BigInt(0));
    if (bal <= BigInt(0)) continue;
    receivable += bal;
    debtors++;
    const age = c.lastChargedAt ? (now.getTime() - c.lastChargedAt.getTime()) / DAY_MS : 0;
    if (age <= 30) aging.d30 += bal;
    else if (age <= 90) aging.d90 += bal;
    else aging.older += bal;
  }

  const locName = new Map(locations.map((l) => [l.id, l.name]));
  const provName = new Map(providers.map((p) => [p.id, p.displayName]));

  // Names only for users who may see patients (the accountant role can; a custom finance-only role may not).
  const showNames = can(ctx, "patients.read");
  const missingList = missingFiscal.sort((a, b) => +b.paidAt - +a.paidAt).slice(0, 50);
  const patients = showNames && missingList.length
    ? await db.patient.findMany({ where: { id: { in: [...new Set(missingList.map((p) => p.patientId))] } }, select: { id: true, firstName: true, lastName: true, patientNumber: true } })
    : [];
  const patientName = new Map(patients.map((p) => [p.id, `${p.lastName} ${p.firstName} (br. ${p.patientNumber})`]));

  return {
    range: q,
    totals: {
      collected: fromPara(collected),
      invoiced: fromPara(invoiced),
      expenses: fromPara(spent),
      result: fromPara(collected - spent),
      receivable: fromPara(receivable),
      debtors,
      payments: payments.length,
      treatments: treatments.length,
    },
    byMethod: rows(byMethod),
    byLocation: rows(byLocation).map((r) => ({ ...r, label: locName.get(r.key) ?? "—" })),
    byDay: [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, v]) => ({ date, amount: fromPara(v) })),
    byProvider: rows(byProvider).map((r) => ({ ...r, label: provName.get(r.key) ?? "—" })),
    byProcedure: rows(byProcedure).slice(0, 10).map((r) => ({
      ...r, count: procedureCount.get(r.key) ?? 0, label: r.key,
    })),
    byCategory: rows(byCategory),
    aging: { d30: fromPara(aging.d30), d90: fromPara(aging.d90), older: fromPara(aging.older) },
    missingFiscal: {
      count: missingFiscal.length,
      amount: fromPara(missingFiscal.reduce((s, p) => s + toPara(p.amount), BigInt(0))),
      items: missingList.map((p) => ({ id: p.id, patientId: p.patientId, patient: patientName.get(p.patientId) ?? null, paidAt: p.paidAt, method: p.method, amount: p.amount.toString() })),
    },
  };
}

export type BusinessReport = Awaited<ReturnType<typeof getBusinessReport>>;
