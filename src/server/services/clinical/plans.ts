import type { Prisma } from "@prisma/client";
import { tenantDb, type TenantTx } from "../../db/tenant-db";
import { assertPermission, type TenantContext } from "../../auth/context";
import { audit, changedFields } from "../../audit";
import { conflict, notFound, validationError } from "../../errors";
import { parseInput } from "../../validate";
import { planItemSchema, planItemStatusSchema, planSchema } from "@/lib/validation";
import { fromPara, sumPara } from "@/lib/money";
import { requirePatient } from "./common";
import { z } from "zod";

const OPEN_ITEM: Prisma.EnumPlanItemStatusFilter = { in: ["planned", "in_progress", "postponed"] };

export const PLAN_INCLUDE = {
  provider: { select: { id: true, displayName: true } },
  items: {
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      procedure: { select: { id: true, name: true } },
      provider: { select: { id: true, displayName: true } },
      treatments: { where: { voidedAt: null }, select: { id: true, performedAt: true, visitId: true } },
    },
  },
} satisfies Prisma.TreatmentPlanInclude;

export type PlanWithItems = Prisma.TreatmentPlanGetPayload<{ include: typeof PLAN_INCLUDE }>;

export function planTotals(plan: PlanWithItems) {
  const active = plan.items.filter((i) => i.status !== "cancelled");
  return {
    total: fromPara(sumPara(active.map((i) => i.price))),
    completed: fromPara(sumPara(active.filter((i) => i.status === "completed").map((i) => i.price))),
    remaining: fromPara(sumPara(active.filter((i) => i.status !== "completed").map((i) => i.price))),
    itemCount: active.length,
    completedCount: active.filter((i) => i.status === "completed").length,
    unpricedCount: active.filter((i) => i.price == null).length,
  };
}

export async function listPlans(ctx: TenantContext, patientId: string) {
  assertPermission(ctx, "clinical.read");
  const db = tenantDb(ctx.tenantId);
  await requirePatient(db, patientId);
  const plans = await db.treatmentPlan.findMany({ where: { patientId }, include: PLAN_INCLUDE, orderBy: { createdAt: "desc" } });
  return plans.map((p) => ({ ...p, totals: planTotals(p) }));
}

export async function getPlan(ctx: TenantContext, planId: string) {
  assertPermission(ctx, "clinical.read");
  const plan = await tenantDb(ctx.tenantId).treatmentPlan.findUnique({ where: { id: planId }, include: PLAN_INCLUDE });
  if (!plan) throw notFound("Plan terapije nije pronađen.");
  return { ...plan, totals: planTotals(plan) };
}

async function checkProvider(tx: TenantTx, providerId: string | null) {
  if (!providerId) return;
  const p = await tx.provider.findUnique({ where: { id: providerId }, select: { active: true } });
  if (!p) throw validationError({ providerId: "Doktor nije pronađen." });
}

export async function createPlan(ctx: TenantContext, patientId: string, raw: unknown) {
  assertPermission(ctx, "clinical.write");
  const input = parseInput(planSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const patient = await requirePatient(db, patientId);
  if (patient.archivedAt) throw conflict("Pacijent je arhiviran.");
  return db.$transaction(async (tx) => {
    await checkProvider(tx, input.providerId);
    const plan = await tx.treatmentPlan.create({ data: { ...input, tenantId: ctx.tenantId, patientId, createdById: ctx.userId } });
    await audit(ctx, { action: "plan.created", entityType: "TreatmentPlan", entityId: plan.id, metadata: { patientId } }, tx);
    return plan;
  });
}

export async function updatePlan(ctx: TenantContext, planId: string, raw: unknown) {
  assertPermission(ctx, "clinical.write");
  const input = parseInput(planSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const plan = await db.treatmentPlan.findUnique({ where: { id: planId } });
  if (!plan) throw notFound("Plan terapije nije pronađen.");
  const fields = changedFields(plan, input);
  await db.$transaction(async (tx) => {
    await checkProvider(tx, input.providerId);
    await tx.treatmentPlan.update({ where: { id: planId }, data: input });
    if (fields.length) await audit(ctx, { action: "plan.updated", entityType: "TreatmentPlan", entityId: planId, metadata: { fields } }, tx);
  });
}

export async function setPlanStatus(ctx: TenantContext, planId: string, raw: unknown) {
  assertPermission(ctx, "clinical.write");
  const { status } = parseInput(z.object({ status: z.enum(["active", "completed", "cancelled"]) }), raw);
  const db = tenantDb(ctx.tenantId);
  const plan = await db.treatmentPlan.findUnique({ where: { id: planId }, include: { items: { select: { status: true } } } });
  if (!plan) throw notFound("Plan terapije nije pronađen.");
  if (status === "completed" && plan.items.some((i) => ["planned", "in_progress", "postponed"].includes(i.status))) {
    throw conflict("Plan ima nezavršene stavke. Završite ih ili otkažite pre zatvaranja plana.");
  }
  await db.$transaction(async (tx) => {
    await tx.treatmentPlan.update({ where: { id: planId }, data: { status } });
    await audit(ctx, { action: "plan.status_changed", entityType: "TreatmentPlan", entityId: planId, metadata: { from: plan.status, to: status } }, tx);
  });
}

async function resolveItemInput(tx: TenantTx, input: z.output<typeof planItemSchema>) {
  let price = input.price;
  if (input.procedureId) {
    const proc = await tx.procedure.findUnique({ where: { id: input.procedureId } });
    if (!proc) throw validationError({ procedureId: "Procedura nije pronađena." });
    if (price === null && proc.defaultPrice != null) price = proc.defaultPrice.toString();
  }
  await checkProvider(tx, input.providerId);
  return {
    ...input,
    price,
    estimatedDate: input.estimatedDate ? new Date(`${input.estimatedDate}T00:00:00Z`) : null,
  };
}

export async function addPlanItem(ctx: TenantContext, planId: string, raw: unknown) {
  assertPermission(ctx, "clinical.write");
  const input = parseInput(planItemSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const plan = await db.treatmentPlan.findUnique({ where: { id: planId }, include: { _count: { select: { items: true } } } });
  if (!plan) throw notFound("Plan terapije nije pronađen.");
  if (plan.status !== "active") throw conflict("Stavke se mogu dodavati samo aktivnom planu.");
  return db.$transaction(async (tx) => {
    const data = await resolveItemInput(tx, input);
    const item = await tx.treatmentPlanItem.create({ data: { ...data, tenantId: ctx.tenantId, planId, sortOrder: plan._count.items } });
    await audit(ctx, { action: "plan.item_added", entityType: "TreatmentPlan", entityId: planId, metadata: { itemId: item.id, tooth: item.toothNumber } }, tx);
    return item;
  });
}

export async function updatePlanItem(ctx: TenantContext, itemId: string, raw: unknown) {
  assertPermission(ctx, "clinical.write");
  const input = parseInput(planItemSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const item = await db.treatmentPlanItem.findUnique({ where: { id: itemId } });
  if (!item) throw notFound("Stavka plana nije pronađena.");
  if (item.status === "completed" || item.status === "cancelled") throw conflict("Završena ili otkazana stavka se ne može menjati.");
  await db.$transaction(async (tx) => {
    const data = await resolveItemInput(tx, input);
    const fields = changedFields(item as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>).filter((f) => f !== "price" || String(item.price ?? "") !== String(data.price ?? ""));
    await tx.treatmentPlanItem.update({ where: { id: itemId }, data });
    await audit(ctx, { action: "plan.item_updated", entityType: "TreatmentPlan", entityId: item.planId, metadata: { itemId, fields } }, tx);
  });
}

/** Manual status changes. "completed" is only reached by recording a treatment in a visit. */
export async function setPlanItemStatus(ctx: TenantContext, itemId: string, raw: unknown) {
  assertPermission(ctx, "clinical.write");
  const { status } = parseInput(planItemStatusSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const item = await db.treatmentPlanItem.findUnique({ where: { id: itemId } });
  if (!item) throw notFound("Stavka plana nije pronađena.");
  if (item.status === "completed") throw conflict("Stavka je završena. Za ispravku stornirajte evidentiranu uslugu u poseti.");
  if (item.status === status) return;
  await db.$transaction(async (tx) => {
    await tx.treatmentPlanItem.update({ where: { id: itemId }, data: { status } });
    await audit(ctx, { action: "plan.item_status_changed", entityType: "TreatmentPlan", entityId: item.planId, metadata: { itemId, from: item.status, to: status } }, tx);
  });
}

/** Open plan items for a patient (used by the visit screen to link treatments). */
export async function openPlanItems(ctx: TenantContext, patientId: string) {
  assertPermission(ctx, "clinical.read");
  return tenantDb(ctx.tenantId).treatmentPlanItem.findMany({
    where: { plan: { patientId, status: "active" }, status: OPEN_ITEM },
    include: { plan: { select: { title: true } }, procedure: { select: { name: true } } },
    orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
  });
}
