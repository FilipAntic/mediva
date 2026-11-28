import { tenantDb } from "../../db/tenant-db";
import { assertPermission, type TenantContext } from "../../auth/context";
import { audit } from "../../audit";
import { conflict, notFound, validationError } from "../../errors";
import { parseInput } from "../../validate";
import { expenseSchema, reportRangeSchema, voidSchema } from "@/lib/validation";
import { todayIn } from "@/lib/dates";

const dateOnly = (d: string) => new Date(`${d}T00:00:00Z`);

export async function listExpenses(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "expenses.read");
  const q = parseInput(reportRangeSchema, raw);
  return tenantDb(ctx.tenantId).expense.findMany({
    where: {
      paidOn: { gte: dateOnly(q.from), lte: dateOnly(q.to) },
      ...(q.locationId ? { OR: [{ locationId: q.locationId }, { locationId: null }] } : {}),
    },
    include: { location: { select: { name: true } } },
    orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }],
  });
}

export async function recordExpense(ctx: TenantContext, raw: unknown, now = new Date()) {
  assertPermission(ctx, "expenses.write");
  const input = parseInput(expenseSchema, raw);
  if (input.paidOn > todayIn(ctx.timezone, now)) throw validationError({ paidOn: "Datum ne može biti u budućnosti." });
  const db = tenantDb(ctx.tenantId);
  if (input.locationId && !(await db.location.findUnique({ where: { id: input.locationId }, select: { id: true } }))) {
    throw validationError({ locationId: "Lokacija nije pronađena." });
  }
  const settings = await db.tenantSettings.findUnique({ where: { tenantId: ctx.tenantId }, select: { currency: true } });
  return db.$transaction(async (tx) => {
    const e = await tx.expense.create({
      data: {
        tenantId: ctx.tenantId, locationId: input.locationId, category: input.category, description: input.description,
        supplier: input.supplier, amount: input.amount, currency: settings?.currency ?? "RSD", method: input.method,
        paidOn: dateOnly(input.paidOn), documentNo: input.documentNo, createdById: ctx.userId,
      },
    });
    await audit(ctx, { action: "expense.recorded", entityType: "Expense", entityId: e.id, metadata: { category: input.category } }, tx);
    return e;
  });
}

export async function voidExpense(ctx: TenantContext, expenseId: string, raw: unknown, now = new Date()) {
  assertPermission(ctx, "expenses.write");
  const { reason } = parseInput(voidSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const e = await db.expense.findUnique({ where: { id: expenseId } });
  if (!e) throw notFound("Trošak nije pronađen.");
  if (e.voidedAt) throw conflict("Trošak je već storniran.");
  return db.$transaction(async (tx) => {
    const updated = await tx.expense.update({ where: { id: expenseId }, data: { voidedAt: now, voidReason: reason, voidedById: ctx.userId } });
    await audit(ctx, { action: "expense.voided", entityType: "Expense", entityId: expenseId }, tx);
    return updated;
  });
}
