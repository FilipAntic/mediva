import { tenantDb } from "../../db/tenant-db";
import { assertPermission, can, type TenantContext } from "../../auth/context";
import { audit } from "../../audit";
import { parseInput } from "../../validate";
import { reportRangeSchema } from "@/lib/validation";
import { dayRangeUtc, formatDate } from "@/lib/dates";
import { t } from "@/i18n";
import { fromPara, toPara } from "@/lib/money";

/**
 * CSV for the accountant, in the format Serbian Excel opens directly: UTF-8 with BOM, ";" separator,
 * decimal comma. Cells that a spreadsheet would treat as formulas are neutralized (CSV injection).
 */
function cell(v: string | null | undefined): string {
  let s = v ?? "";
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const money = (v: { toString(): string }) => fromPara(toPara(v)).replace(".", ",");
const csv = (header: string[], lines: (string | null)[][]) =>
  "﻿" + [header, ...lines].map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";

export async function exportCsv(ctx: TenantContext, kind: "payments" | "expenses", raw: unknown) {
  assertPermission(ctx, "reports.read");
  const q = parseInput(reportRangeSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const tz = ctx.timezone;
  let body: string;
  let count: number;
  if (kind === "payments") {
    const names = can(ctx, "patients.read");
    const rows = await db.payment.findMany({
      where: {
        voidedAt: null, locationId: q.locationId ?? undefined,
        paidAt: { gte: dayRangeUtc(q.from, tz).start, lt: dayRangeUtc(q.to, tz).end },
      },
      include: { location: { select: { name: true } }, patient: { select: { firstName: true, lastName: true, patientNumber: true } } },
      orderBy: { paidAt: "asc" },
    });
    count = rows.length;
    body = csv(
      ["Datum", "Pacijent", "Br. kartona", "Način plaćanja", "Iznos", "Valuta", "Lokacija", "Broj fiskalnog računa"],
      rows.map((p) => [
        formatDate(p.paidAt, tz),
        names ? `${p.patient.lastName} ${p.patient.firstName}` : "",
        names ? String(p.patient.patientNumber) : "",
        t.paymentMethod[p.method], money(p.amount), p.currency, p.location.name, p.fiscalReceiptNo,
      ]),
    );
  } else {
    assertPermission(ctx, "expenses.read");
    const rows = await db.expense.findMany({
      where: {
        voidedAt: null,
        paidOn: { gte: new Date(`${q.from}T00:00:00Z`), lte: new Date(`${q.to}T00:00:00Z`) },
        ...(q.locationId ? { OR: [{ locationId: q.locationId }, { locationId: null }] } : {}),
      },
      include: { location: { select: { name: true } } },
      orderBy: { paidOn: "asc" },
    });
    count = rows.length;
    body = csv(
      ["Datum", "Kategorija", "Opis", "Dobavljač", "Broj dokumenta", "Način plaćanja", "Iznos", "Valuta", "Lokacija"],
      rows.map((e) => [
        formatDate(e.paidOn, "UTC"), t.expenseCategory[e.category], e.description, e.supplier, e.documentNo,
        t.paymentMethod[e.method], money(e.amount), e.currency, e.location?.name ?? "Cela ordinacija",
      ]),
    );
  }
  await audit(ctx, { action: "report.exported", entityType: "Tenant", entityId: ctx.tenantId, metadata: { kind, from: q.from, to: q.to, rows: count } });
  return { body, filename: `mediva-${kind === "payments" ? "uplate" : "troskovi"}-${q.from}-${q.to}.csv` };
}
