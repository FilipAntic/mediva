import { z } from "zod";
import type { LabResult, LabSusceptibility, Sex } from "@prisma/client";
import { biohemTestCode } from "./biohem-catalog";
import { isValidJmbg } from "../jmbg";
import { protocolYear } from "./protocol-number";

/**
 * Biohem's Firestore export (written by `~/workspace/biohem-2/scripts/export-for-mediva.mjs`) and its
 * translation into Mediva records. Pure: no database. Timestamps in the export are ISO strings.
 */

const isoDateTime = z.string().datetime({ offset: true }).nullable().optional();
const loose = <T extends z.ZodRawShape>(shape: T) => z.object(shape).passthrough();

const exportAnalysis = loose({
  id: z.string(),
  generalType: z.string().optional(),
  type: z.string().optional(),
  subType: z.string().nullable().optional(),
  culture: z.string().nullable().optional(),
  result: z.string().nullable().optional(),
  bacterias: z.array(loose({ name: z.string().optional(), value: z.string().nullable().optional(), antibiotics: z.record(z.string(), z.string()).nullable().optional() })).nullable().optional(),
  comment: z.string().nullable().optional(),
  directive: z.string().nullable().optional(),
  deleted: z.boolean().nullable().optional(),
  price: z.number().nullable().optional(),
  doneResult: z.boolean().nullable().optional(),
  method: z.string().nullable().optional(),
  referenceValues: z.string().nullable().optional(),
  createdAt: isoDateTime,
  dateOfIssue: isoDateTime,
  dateOfSampling: isoDateTime,
});

const exportProtocol = loose({
  id: z.string(),
  protocolId: z.union([z.string(), z.number()]).optional(),
  diagnosis: z.string().nullable().optional(),
  pregnant: z.boolean().nullable().optional(),
  createdAt: isoDateTime,
  createdByProperty: z.string().nullable().optional(),
  analysis: z.array(exportAnalysis).default([]),
});

const exportUser = loose({
  id: z.string(),
  userId: z.union([z.string(), z.number()]).optional(),
  firstname: z.string().nullable().optional(),
  lastname: z.string().nullable().optional(),
  jmbg: z.string().nullable().optional(),
  dateOfBirth: isoDateTime,
  email: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  telephoneNumber: z.string().nullable().optional(),
  gender: z.string().nullable().optional(),
  deleted: z.boolean().nullable().optional(),
  createdAt: isoDateTime,
  createdByProperty: z.string().nullable().optional(),
  protocols: z.array(exportProtocol).default([]),
});

export const biohemExportSchema = z.object({
  exportedAt: z.string(),
  /** Firestore property id → lab name ("PRESEVO", "BUJANOVAC"). */
  properties: z.record(z.string(), z.string()),
  /** Realtime-database protocol counters: property id → year → next number Biohem would hand out. */
  protocolCounters: z.record(z.string(), z.record(z.string(), z.number())).default({}),
  users: z.array(exportUser),
});

export type BiohemExport = z.infer<typeof biohemExportSchema>;
type ExportUser = BiohemExport["users"][number];
type ExportProtocol = ExportUser["protocols"][number];
type ExportAnalysis = ExportProtocol["analysis"][number];

export interface ImportedPatient {
  legacyId: string;
  patientNumber: number | null;
  firstName: string;
  lastName: string;
  dateOfBirth: Date | null;
  sex: Sex;
  nationalId: string | null;
  invalidNationalId: boolean;
  email: string | null;
  phone: string | null;
  address: string | null;
  archived: boolean;
  createdAt: Date | null;
}

export interface ImportedAnalysis {
  legacyId: string;
  testCode: string;
  kind: "culture" | "covid_legacy";
  price: string | null;
  result: LabResult | null;
  comment: string | null;
  directive: string | null;
  sampledAt: Date | null;
  resultIssuedAt: Date | null;
  done: boolean;
  cancelled: boolean;
  isolates: { organismName: string; colonyCount: string | null; susceptibilities: { antibioticName: string; value: LabSusceptibility }[] }[];
  legacyData: Record<string, string> | null;
}

export interface ImportedProtocol {
  legacyId: string;
  patientLegacyId: string;
  /** Biohem lab name ("PRESEVO"), mapped to a Mediva location by the importer. */
  lab: string | null;
  number: number | null;
  year: number;
  createdAt: Date;
  diagnosis: string | null;
  isPregnant: boolean;
  analyses: ImportedAnalysis[];
}

const RESULT: Record<string, LabResult> = { POSITIVE: "positive", NEGATIVE: "negative" };
const SUSCEPTIBILITIES = new Set(["R", "I", "S"]);
/** When an import has no date at all, it still needs one; the export date is the honest fallback. */
const fallbackDate = (value: string | null | undefined, fallback: Date) => (value ? new Date(value) : fallback);
const optionalDate = (value: string | null | undefined) => (value ? new Date(value) : null);
const text = (value: string | null | undefined) => (value && value.trim() ? value.trim() : null);

/** "MARKO petrović" → "Marko Petrović" (Biohem stored names as typed). */
export function titleCase(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_m, sep: string, letter: string) => sep + letter.toUpperCase());
}

function sexOf(gender: string | null | undefined): Sex {
  const g = (gender ?? "").toUpperCase();
  return g === "MALE" ? "male" : g === "FEMALE" ? "female" : "unknown";
}

function toNumber(value: string | number | undefined): number | null {
  const n = typeof value === "number" ? value : Number.parseInt(value ?? "", 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function mapPatient(user: ExportUser): ImportedPatient {
  const jmbg = text(user.jmbg);
  return {
    legacyId: `users/${user.id}`,
    patientNumber: toNumber(user.userId),
    firstName: titleCase(user.firstname) || "Nepoznato",
    lastName: titleCase(user.lastname) || "Nepoznato",
    dateOfBirth: optionalDate(user.dateOfBirth),
    sex: sexOf(user.gender),
    nationalId: jmbg && isValidJmbg(jmbg) ? jmbg : null,
    invalidNationalId: !!jmbg && !isValidJmbg(jmbg),
    email: text(user.email)?.toLowerCase() ?? null,
    phone: text(user.telephoneNumber),
    address: text(user.address),
    archived: user.deleted === true,
    createdAt: optionalDate(user.createdAt),
  };
}

function mapIsolates(a: ExportAnalysis): ImportedAnalysis["isolates"] {
  return (a.bacterias ?? [])
    .filter((b) => text(b.name))
    .map((b) => ({
      organismName: text(b.name)!,
      colonyCount: text(b.value),
      susceptibilities: Object.entries(b.antibiotics ?? {})
        .filter(([, value]) => SUSCEPTIBILITIES.has(value))
        .map(([antibioticName, value]) => ({ antibioticName, value: value as LabSusceptibility })),
    }));
}

export function mapAnalysis(a: ExportAnalysis, legacyId: string, fallback: Date): ImportedAnalysis {
  const isCovid = (a.generalType ?? "").toUpperCase() === "COVID";
  const result = RESULT[(a.result ?? "").toUpperCase()] ?? null;
  const issuedAt = optionalDate(a.dateOfIssue);
  const done = isCovid ? true : a.doneResult === true;
  return {
    legacyId,
    testCode: isCovid ? `COVID:${a.type ?? "TEST"}` : biohemTestCode(a.type ?? "NEPOZNATO", a.subType, a.culture),
    kind: isCovid ? "covid_legacy" : "culture",
    price: typeof a.price === "number" && a.price >= 0 ? a.price.toFixed(2) : null,
    result,
    comment: text(a.comment),
    directive: text(a.directive),
    sampledAt: optionalDate(a.dateOfSampling),
    resultIssuedAt: done ? (issuedAt ?? fallbackDate(a.createdAt, fallback)) : null,
    done,
    cancelled: a.deleted === true,
    isolates: result === "positive" ? mapIsolates(a) : [],
    legacyData: isCovid ? Object.fromEntries(Object.entries({ type: a.type, method: a.method, referenceValues: a.referenceValues }).filter(([, v]) => !!v)) as Record<string, string> : null,
  };
}

export function mapProtocol(user: ExportUser, protocol: ExportProtocol, properties: Record<string, string>, opts: { exportedAt: Date; timezone: string }): ImportedProtocol {
  const createdAt = fallbackDate(protocol.createdAt, fallbackDate(user.createdAt, opts.exportedAt));
  const property = protocol.createdByProperty ?? user.createdByProperty ?? null;
  const legacyId = `users/${user.id}/protocols/${protocol.id}`;
  return {
    legacyId,
    patientLegacyId: `users/${user.id}`,
    lab: property ? (properties[property] ?? null) : null,
    number: toNumber(protocol.protocolId),
    year: protocolYear(createdAt, opts.timezone),
    createdAt,
    diagnosis: text(protocol.diagnosis),
    isPregnant: protocol.pregnant === true,
    analyses: protocol.analysis.map((a) => mapAnalysis(a, `${legacyId}/analysis/${a.id}`, createdAt)),
  };
}
