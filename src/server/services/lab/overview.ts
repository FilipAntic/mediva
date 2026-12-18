import { tenantDb } from "../../db/tenant-db";
import { assertPermission, type TenantContext } from "../../auth/context";
import { dayRangeUtc } from "@/lib/dates";
import { summarizeYear, type LabOverview } from "@/lib/lab/overview";
import { canSeeLabAmounts } from "./common";

const FIRST_YEAR = 2000;

/** The year overview (Biohem's dashboard). Money only for users who see finances. */
export async function getLabOverview(ctx: TenantContext, year: number, now = new Date()): Promise<LabOverview & { showValues: boolean }> {
  assertPermission(ctx, "lab.read");
  const safeYear = Number.isInteger(year) && year >= FIRST_YEAR && year <= now.getUTCFullYear() + 1 ? year : now.getUTCFullYear();
  const rows = await tenantDb(ctx.tenantId).labAnalysis.findMany({
    where: {
      cancelledAt: null,
      protocol: {
        status: { not: "cancelled" },
        createdAt: { gte: dayRangeUtc(`${safeYear}-01-01`, ctx.timezone).start, lt: dayRangeUtc(`${safeYear}-12-31`, ctx.timezone).end },
      },
    },
    select: {
      price: true, result: true, doneAt: true,
      testType: { select: { name: true } },
      protocol: { select: { createdAt: true, location: { select: { name: true } } } },
    },
  });
  const showValues = canSeeLabAmounts(ctx);
  const overview = summarizeYear(
    rows.map((r) => ({
      createdAt: r.protocol.createdAt, locationName: r.protocol.location.name, testTypeName: r.testType.name,
      price: showValues ? r.price : null, result: r.result, isDone: !!r.doneAt,
    })),
    { year: safeYear, timezone: ctx.timezone, now },
  );
  return { ...overview, showValues };
}
