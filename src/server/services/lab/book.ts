import type { Prisma } from "@prisma/client";
import { tenantDb } from "../../db/tenant-db";
import { assertPermission, type TenantContext } from "../../auth/context";
import { audit } from "../../audit";
import { parseInput } from "../../validate";
import { labBookQuerySchema } from "@/lib/validation";
import { dayRangeUtc, formatDate, formatTime } from "@/lib/dates";
import { findNumberGaps } from "@/lib/lab/protocol-book";
import { formatProtocolNumber } from "@/lib/lab/protocol-number";
import { fromPara, sumPara, toPara } from "@/lib/money";
import { toCsv } from "@/lib/csv";
import { canSeeLabAmounts } from "./common";

const SEX_SHORT = { male: "M", female: "Ž", unknown: "" } as const;
const BOOK_LIMIT = 5000;

function rangeWhere(ctx: TenantContext, raw: unknown) {
  const q = parseInput(labBookQuerySchema, raw);
  const where: Prisma.LabProtocolWhereInput = {
    createdAt: { gte: dayRangeUtc(q.from, ctx.timezone).start, lt: dayRangeUtc(q.to, ctx.timezone).end },
    ...(q.location === "all" ? {} : { locationId: q.location }),
  };
  return { q, where };
}

function resultText(a: { cancelledAt: Date | null; result: "negative" | "positive" | null; doneAt: Date | null; isolates: { organismName: string; colonyCount: string | null }[] }) {
  if (a.cancelledAt) return "uklonjena";
  if (!a.result) return "u radu";
  if (a.result === "negative") return a.doneAt ? "Negativan" : "Negativan (u radu)";
  const organisms = a.isolates.map((i) => `${i.organismName}${i.colonyCount ? ` ${i.colonyCount}` : ""}`).join(", ");
  return organisms || "Pozitivan";
}

/**
 * The protocol book for a period: every protocol in number order per location and year, cancelled ones
 * included, with each sequence's first and last number and any missing numbers.
 */
export async function getProtocolBook(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "lab.read", "patients.read");
  const { q, where } = rangeWhere(ctx, raw);
  const protocols = await tenantDb(ctx.tenantId).labProtocol.findMany({
    where,
    take: BOOK_LIMIT,
    orderBy: [{ location: { name: "asc" } }, { year: "asc" }, { number: "asc" }],
    include: {
      location: { select: { name: true } },
      patient: { select: { firstName: true, lastName: true, dateOfBirth: true, sex: true, patientNumber: true } },
      analyses: { orderBy: { sortOrder: "asc" }, include: { testType: { select: { name: true } }, isolates: { select: { organismName: true, colonyCount: true } } } },
    },
  });
  const sequences = new Map<string, { locationName: string; year: number; numbers: number[]; cancelled: number }>();
  for (const p of protocols) {
    const key = `${p.locationId}:${p.year}`;
    const seq = sequences.get(key) ?? { locationName: p.location.name, year: p.year, numbers: [], cancelled: 0 };
    seq.numbers.push(p.number);
    if (p.status === "cancelled") seq.cancelled++;
    sequences.set(key, seq);
  }
  const showPrices = canSeeLabAmounts(ctx);
  const rows = protocols.map((p) => ({
    id: p.id,
    number: formatProtocolNumber(p.number),
    year: p.year,
    location: p.location.name,
    date: formatDate(p.createdAt, ctx.timezone),
    time: formatTime(p.createdAt, ctx.timezone),
    patient: `${p.patient.lastName} ${p.patient.firstName}`,
    patientNumber: p.patient.patientNumber,
    dateOfBirth: p.patient.dateOfBirth ? formatDate(p.patient.dateOfBirth, "UTC") : "",
    sex: SEX_SHORT[p.patient.sex],
    referredBy: p.referredBy ?? "Po sopstvenom zahtevu",
    cancelled: p.status === "cancelled",
    cancelReason: p.cancelReason,
    analyses: p.analyses.map((a) => ({
      name: a.testType.name,
      result: resultText(a),
      directive: a.directive,
      price: showPrices && !a.cancelledAt && p.status !== "cancelled" ? a.price : null,
    })),
  }));
  const total = showPrices ? sumPara(rows.flatMap((r) => r.analyses.map((a) => a.price))) : null;
  return {
    query: q,
    rows,
    sequences: [...sequences.values()].map((s) => ({
      locationName: s.locationName, year: s.year, count: s.numbers.length, cancelled: s.cancelled,
      first: Math.min(...s.numbers), last: Math.max(...s.numbers), gaps: findNumberGaps(s.numbers),
    })),
    total: total === null ? null : fromPara(total),
    truncated: protocols.length === BOOK_LIMIT,
  };
}

/** How many analyses of each kind were done in the period (protocols and analyses that were not cancelled). */
export async function countLabAnalysesByType(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "lab.read");
  const { where } = rangeWhere(ctx, raw);
  const db = tenantDb(ctx.tenantId);
  const groups = await db.labAnalysis.groupBy({
    by: ["testTypeId"],
    where: { cancelledAt: null, protocol: { ...where, status: { not: "cancelled" } } },
    _count: { _all: true },
    _sum: { price: true },
  });
  const types = await db.labTestType.findMany({ where: { id: { in: groups.map((g) => g.testTypeId) } }, select: { id: true, name: true, groupName: true } });
  const typeById = new Map(types.map((t) => [t.id, t]));
  const showPrices = canSeeLabAmounts(ctx);
  return groups
    .map((g) => ({
      name: typeById.get(g.testTypeId)?.name ?? "—",
      groupName: typeById.get(g.testTypeId)?.groupName ?? "",
      count: g._count._all,
      amount: showPrices ? fromPara(toPara(g._sum.price)) : null,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "sr"));
}

/** The protocol book as CSV (one line per analysis), for Excel or the inspector. */
export async function exportProtocolBookCsv(ctx: TenantContext, raw: unknown) {
  const book = await getProtocolBook(ctx, raw);
  const lines = book.rows.flatMap((r) =>
    (r.analyses.length ? r.analyses : [{ name: "", result: "", directive: null, price: null }]).map((a) => [
      r.number, String(r.year), r.location, r.date, r.patient, String(r.patientNumber), r.dateOfBirth, r.sex, r.referredBy,
      a.name, r.cancelled ? `STORNIRAN${r.cancelReason ? `: ${r.cancelReason}` : ""}` : a.result,
      a.directive, a.price === null ? "" : fromPara(toPara(a.price)).replace(".", ","),
    ]),
  );
  const body = toCsv(
    ["Br. protokola", "Godina", "Lokacija", "Datum", "Pacijent", "Br. kartona", "Datum rođenja", "Pol", "Ko šalje", "Analiza", "Rezultat", "Direktiva", "Cena"],
    lines,
  );
  await audit(ctx, {
    action: "report.exported", entityType: "Tenant", entityId: ctx.tenantId,
    metadata: { kind: "lab_protocol_book", from: book.query.from, to: book.query.to, rows: lines.length },
  });
  return { body, filename: `knjiga-protokola-${book.query.from}-${book.query.to}.csv` };
}

/**
 * Biohem's "Analize u vremenskom okviru": per patient, each protocol of the period with its analyses and
 * their "Direktiva". Cancelled protocols and removed analyses are left out.
 */
export async function getAnalysesByPatient(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "lab.read", "patients.read");
  const { q, where } = rangeWhere(ctx, raw);
  const protocols = await tenantDb(ctx.tenantId).labProtocol.findMany({
    where: { ...where, status: { not: "cancelled" } },
    take: BOOK_LIMIT,
    orderBy: [{ patient: { lastName: "asc" } }, { patient: { firstName: "asc" } }, { createdAt: "asc" }],
    include: {
      patient: { select: { id: true, firstName: true, lastName: true, dateOfBirth: true, sex: true, patientNumber: true } },
      analyses: { where: { cancelledAt: null }, orderBy: { sortOrder: "asc" }, select: { directive: true, testType: { select: { name: true } } } },
    },
  });
  const byPatient = new Map<string, {
    patientNumber: number; patient: string; dateOfBirth: string; sex: string;
    protocols: { number: string; date: string; analyses: { name: string; directive: string | null }[] }[];
  }>();
  for (const p of protocols) {
    const entry = byPatient.get(p.patient.id) ?? {
      patientNumber: p.patient.patientNumber,
      patient: `${p.patient.lastName} ${p.patient.firstName}`,
      dateOfBirth: p.patient.dateOfBirth ? formatDate(p.patient.dateOfBirth, "UTC") : "",
      sex: SEX_SHORT[p.patient.sex],
      protocols: [],
    };
    entry.protocols.push({
      number: formatProtocolNumber(p.number),
      date: formatDate(p.createdAt, ctx.timezone),
      analyses: p.analyses.map((a) => ({ name: a.testType.name, directive: a.directive })),
    });
    byPatient.set(p.patient.id, entry);
  }
  return { query: q, patients: [...byPatient.values()], truncated: protocols.length === BOOK_LIMIT };
}
