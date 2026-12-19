import type { LabProtocolStatus, Prisma } from "@prisma/client";
import { tenantDb } from "../../db/tenant-db";
import { assertPermission, type TenantContext } from "../../auth/context";
import { paidByProtocol } from "./charges";
import { sumPara } from "@/lib/money";
import { dayRangeUtc, isIsoDate, todayIn } from "@/lib/dates";
import { canSeeLabAmounts } from "./common";

const LIST_LIMIT = 200;
const STATUSES: readonly LabProtocolStatus[] = ["open", "completed", "cancelled"];

export interface LabProtocolFilters {
  /** ISO date in the lab's time zone; default today. Ignored when searching. */
  date?: string;
  status?: string;
  /** Protocol number or patient name. */
  q?: string;
  /** "all" for every location; default the user's current location. */
  location?: string;
}

function searchWhere(q: string): Prisma.LabProtocolWhereInput {
  const asNumber = Number(q);
  if (/^\d{1,7}$/.test(q)) return { number: asNumber };
  const words = q.split(/\s+/).filter(Boolean).slice(0, 3);
  return {
    AND: words.map((w) => ({
      patient: { OR: [{ firstName: { contains: w, mode: "insensitive" } }, { lastName: { contains: w, mode: "insensitive" } }] },
    })),
  };
}

/** Protocols of a day (or a search across all days), newest first. */
export async function listLabProtocols(ctx: TenantContext, filters: LabProtocolFilters, now = new Date()) {
  assertPermission(ctx, "lab.read");
  const q = filters.q?.trim() ?? "";
  const date = filters.date && isIsoDate(filters.date) ? filters.date : todayIn(ctx.timezone, now);
  const status = STATUSES.find((s) => s === filters.status);
  const day = dayRangeUtc(date, ctx.timezone);
  const allLocations = filters.location === "all";
  const whereAnywhere: Prisma.LabProtocolWhereInput = {
    ...(status ? { status } : {}),
    ...(q ? searchWhere(q) : { createdAt: { gte: day.start, lt: day.end } }),
  };
  const items = await tenantDb(ctx.tenantId).labProtocol.findMany({
    where: allLocations ? whereAnywhere : { ...whereAnywhere, locationId: ctx.locationId },
    orderBy: [{ createdAt: "desc" }],
    take: LIST_LIMIT,
    include: {
      location: { select: { name: true } },
      patient: { select: { id: true, patientNumber: true, firstName: true, lastName: true } },
      analyses: { where: { cancelledAt: null }, orderBy: { sortOrder: "asc" }, select: { doneAt: true, price: true, testType: { select: { name: true } } } },
    },
  });
  // An empty list at this location may only mean that the work is recorded at another one.
  const elsewhereCount = items.length === 0 && !allLocations ? await tenantDb(ctx.tenantId).labProtocol.count({ where: whereAnywhere }) : 0;
  // Payment state only for users who may see finances.
  const paid = canSeeLabAmounts(ctx) ? await paidByProtocol(tenantDb(ctx.tenantId), items.map((p) => p.id)) : null;
  const billing = paid
    ? new Map(items.map((p) => {
        const chargePara = p.status === "cancelled" ? BigInt(0) : sumPara(p.analyses.map((a) => a.price));
        return [p.id, { chargePara, duePara: chargePara - (paid.get(p.id) ?? BigInt(0)) }];
      }))
    : null;
  return { date, q, status: status ?? null, items, billing, elsewhereCount };
}

/** A patient's protocols for the patient record, newest first. */
export async function listPatientLabProtocols(ctx: TenantContext, patientId: string) {
  assertPermission(ctx, "lab.read");
  return tenantDb(ctx.tenantId).labProtocol.findMany({
    where: { patientId },
    orderBy: { createdAt: "desc" },
    include: {
      location: { select: { name: true } },
      analyses: { where: { cancelledAt: null }, orderBy: { sortOrder: "asc" }, select: { testType: { select: { name: true } } } },
    },
  });
}
