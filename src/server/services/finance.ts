import { tenantDb } from "../db/tenant-db";
import { resolveLocationId } from "./locations";
import { assertPermission, type TenantContext } from "../auth/context";
import { audit } from "../audit";
import { conflict, notFound, validationError } from "../errors";
import { parseInput } from "../validate";
import { fiscalReceiptSchema, paymentSchema, voidSchema } from "@/lib/validation";
import { fromPara, sumPara } from "@/lib/money";
import { todayIn, zonedToUtc } from "@/lib/dates";
import { requirePatient } from "./clinical/common";
import { labCharges } from "./lab/charges";

/**
 * Patient financial summary. Definitions (shown in the UI):
 * - charged: sum of performed, non-voided treatments (services rendered)
 * - paid: sum of non-voided payments received
 * - balance: charged − paid (positive = patient owes the clinic, negative = credit/advance)
 * - planned: estimated value of open items in active treatment plans (not owed yet)
 * This is an operational ledger, not an invoice or fiscal record (Phase 5).
 */
export async function getPatientFinance(ctx: TenantContext, patientId: string) {
  assertPermission(ctx, "finance.read");
  const db = tenantDb(ctx.tenantId);
  await requirePatient(db, patientId);
  const [treatments, payments, openItems, settings, lab] = await Promise.all([
    db.treatment.findMany({ where: { patientId }, orderBy: { performedAt: "desc" }, include: { provider: { select: { displayName: true } } } }),
    db.payment.findMany({ where: { patientId }, orderBy: { paidAt: "desc" } }),
    db.treatmentPlanItem.findMany({
      where: { plan: { patientId, status: "active" }, status: { in: ["planned", "in_progress", "postponed"] } },
      select: { price: true },
    }),
    db.tenantSettings.findUnique({ where: { tenantId: ctx.tenantId }, select: { currency: true } }),
    labCharges(db, { patientId }),
  ]);
  const charged = sumPara(treatments.filter((t) => !t.voidedAt).map((t) => t.price)) + lab.reduce((s, c) => s + c.amountPara, BigInt(0));
  const paid = sumPara(payments.filter((p) => !p.voidedAt).map((p) => p.amount));
  return {
    currency: settings?.currency ?? "RSD",
    totals: {
      charged: fromPara(charged),
      paid: fromPara(paid),
      balance: fromPara(charged - paid),
      planned: fromPara(sumPara(openItems.map((i) => i.price))),
      unpricedPlanned: openItems.filter((i) => i.price == null).length,
    },
    treatments,
    payments,
    labCharges: lab,
  };
}

export async function recordPayment(ctx: TenantContext, patientId: string, raw: unknown, now = new Date()) {
  assertPermission(ctx, "finance.write");
  const input = parseInput(paymentSchema, raw);
  const db = tenantDb(ctx.tenantId);
  await requirePatient(db, patientId);
  if (input.paidAt > todayIn(ctx.timezone, now)) throw conflict("Datum uplate ne može biti u budućnosti.");
  const settings = await db.tenantSettings.findUnique({ where: { tenantId: ctx.tenantId }, select: { currency: true } });
  const locationId = await resolveLocationId(ctx, input.locationId);
  if (input.labProtocolId) {
    const protocol = await db.labProtocol.findUnique({ where: { id: input.labProtocolId }, select: { patientId: true, status: true } });
    if (!protocol || protocol.patientId !== patientId) throw validationError({ labProtocolId: "Protokol ne pripada ovom pacijentu." });
    if (protocol.status === "cancelled") throw conflict("Protokol je storniran; uplata se ne može vezati za njega.");
  }
  const paidAt = input.paidAt === todayIn(ctx.timezone, now) ? now : zonedToUtc(input.paidAt, "12:00", ctx.timezone);
  return db.$transaction(async (tx) => {
    const p = await tx.payment.create({
      data: {
        tenantId: ctx.tenantId, patientId, amount: input.amount, currency: settings?.currency ?? "RSD",
        method: input.method, locationId, paidAt, note: input.note, receivedById: ctx.userId, labProtocolId: input.labProtocolId,
        ...(input.fiscalReceiptNo ? { fiscalReceiptNo: input.fiscalReceiptNo, fiscalRecordedAt: now, fiscalRecordedById: ctx.userId } : {}),
      },
    });
    await audit(ctx, { action: "payment.recorded", entityType: "Patient", entityId: patientId, metadata: { paymentId: p.id, method: input.method } }, tx);
    return p;
  });
}

export async function voidPayment(ctx: TenantContext, paymentId: string, raw: unknown, now = new Date()) {
  assertPermission(ctx, "finance.write");
  const { reason } = parseInput(voidSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const p = await db.payment.findUnique({ where: { id: paymentId } });
  if (!p) throw notFound("Uplata nije pronađena.");
  if (p.voidedAt) throw conflict("Uplata je već stornirana.");
  await db.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: paymentId }, data: { voidedAt: now, voidReason: reason, voidedById: ctx.userId } });
    await audit(ctx, { action: "payment.voided", entityType: "Patient", entityId: p.patientId, metadata: { paymentId } }, tx);
  });
}

/**
 * Record the fiscal receipt number issued for a payment by the clinic's fiscal device / ESIR.
 * Mediva does not issue fiscal receipts itself; this links the payment to the receipt for reconciliation.
 */
export async function setPaymentFiscalReceipt(ctx: TenantContext, paymentId: string, raw: unknown, now = new Date()) {
  assertPermission(ctx, "finance.write");
  const { fiscalReceiptNo } = parseInput(fiscalReceiptSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const p = await db.payment.findUnique({ where: { id: paymentId } });
  if (!p) throw notFound("Uplata nije pronađena.");
  if (p.voidedAt) throw conflict("Uplata je stornirana.");
  return db.$transaction(async (tx) => {
    const updated = await tx.payment.update({
      where: { id: paymentId },
      data: { fiscalReceiptNo, fiscalRecordedAt: now, fiscalRecordedById: ctx.userId },
    });
    await audit(ctx, {
      action: "payment.fiscal_recorded", entityType: "Patient", entityId: p.patientId,
      metadata: { paymentId, replaced: p.fiscalReceiptNo !== null },
    }, tx);
    return updated;
  });
}
