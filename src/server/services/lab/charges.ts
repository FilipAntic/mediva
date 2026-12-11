import type { TenantDb } from "../../db/tenant-db";
import { assertPermission, can, type TenantContext } from "../../auth/context";
import { tenantDb } from "../../db/tenant-db";
import { notFound } from "../../errors";
import { sumPara, toPara } from "@/lib/money";

/** What a laboratory protocol costs the patient: its analyses that are not removed. A cancelled protocol costs nothing. */
export interface LabCharge {
  protocolId: string;
  patientId: string;
  number: number;
  year: number;
  createdAt: Date;
  amountPara: bigint;
}

export async function labCharges(db: TenantDb, filter: { patientId?: string } = {}): Promise<LabCharge[]> {
  const protocols = await db.labProtocol.findMany({
    where: { status: { not: "cancelled" }, ...(filter.patientId ? { patientId: filter.patientId } : {}) },
    select: { id: true, patientId: true, number: true, year: true, createdAt: true, analyses: { where: { cancelledAt: null }, select: { price: true } } },
  });
  return protocols.map((p) => ({
    protocolId: p.id, patientId: p.patientId, number: p.number, year: p.year, createdAt: p.createdAt,
    amountPara: sumPara(p.analyses.map((a) => a.price)),
  }));
}

/** Paid amount (non-voided payments) per protocol. */
export async function paidByProtocol(db: TenantDb, protocolIds: readonly string[]): Promise<Map<string, bigint>> {
  if (protocolIds.length === 0) return new Map();
  const rows = await db.payment.groupBy({
    by: ["labProtocolId"], where: { labProtocolId: { in: [...protocolIds] }, voidedAt: null }, _sum: { amount: true },
  });
  return new Map(rows.map((r) => [r.labProtocolId!, toPara(r._sum.amount)]));
}

/** Charge, payments and what is left to pay for one protocol (finance permission). */
export async function getLabProtocolBilling(ctx: TenantContext, protocolId: string) {
  assertPermission(ctx, "finance.read");
  const db = tenantDb(ctx.tenantId);
  const protocol = await db.labProtocol.findUnique({
    where: { id: protocolId },
    select: { status: true, analyses: { where: { cancelledAt: null }, select: { price: true } } },
  });
  if (!protocol) throw notFound("Protokol nije pronađen.");
  const payments = await db.payment.findMany({ where: { labProtocolId: protocolId }, orderBy: { paidAt: "desc" } });
  const chargePara = protocol.status === "cancelled" ? BigInt(0) : sumPara(protocol.analyses.map((a) => a.price));
  const paidPara = sumPara(payments.filter((p) => !p.voidedAt).map((p) => p.amount));
  return { chargePara, paidPara, duePara: chargePara - paidPara, payments, canRecord: can(ctx, "finance.write") };
}
