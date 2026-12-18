import { tenantDb, type TenantTx } from "../../db/tenant-db";
import { auditSystem } from "../../audit";
import { raiseProtocolCounter } from "./numbering";
import { protocolStatusFor } from "@/lib/lab/protocol-status";
import { buildSearchName, phoneToDigits } from "@/lib/text";
import {
  mapPatient, mapProtocol, type BiohemExport, type ImportedAnalysis, type ImportedPatient, type ImportedProtocol,
} from "@/lib/lab/biohem-import";
import { BIOHEM_TEST_TYPES } from "@/lib/lab/biohem-catalog";

/** Counts only: the report is printed in a terminal and must not carry patient data. */
export interface BiohemImportReport {
  applied: boolean;
  patients: { created: number; alreadyThere: number; invalidNationalIds: number; archived: number };
  protocols: { created: number; alreadyThere: number; withoutNumber: number; withoutLocation: number; numberTaken: number; cancelled: number };
  analyses: { created: number; cancelled: number; covid: number };
  testTypesCreated: number;
  pricesFilled: number;
  counters: { location: string; year: number; next: number }[];
}

export interface BiohemImportInput {
  tenantId: string;
  data: BiohemExport;
  /** Biohem lab name ("PRESEVO") → Mediva location id. */
  locationsByLab: Record<string, string>;
  timezone: string;
  /** false = dry run: everything is done in a transaction that is rolled back. */
  apply: boolean;
}

const IMPORT_GROUP = "Uvezeno iz starog programa";
const ALL_ANALYSES_REMOVED = "Sve analize su bile obrisane u starom programu.";
const TRANSACTION_TIMEOUT_MS = 30 * 60 * 1000;

class DryRunRollback extends Error {}

function emptyReport(apply: boolean): BiohemImportReport {
  return {
    applied: apply,
    patients: { created: 0, alreadyThere: 0, invalidNationalIds: 0, archived: 0 },
    protocols: { created: 0, alreadyThere: 0, withoutNumber: 0, withoutLocation: 0, numberTaken: 0, cancelled: 0 },
    analyses: { created: 0, cancelled: 0, covid: 0 },
    testTypesCreated: 0,
    pricesFilled: 0,
    counters: [],
  };
}

/** Test types for every code the export uses; codes the catalog does not know are added switched off. */
async function ensureTestTypes(tx: TenantTx, tenantId: string, protocols: ImportedProtocol[], report: BiohemImportReport) {
  const existing = await tx.labTestType.findMany({ select: { id: true, code: true } });
  const idByCode = new Map(existing.map((t) => [t.code, t.id]));
  const missing = new Map<string, ImportedAnalysis["kind"]>();
  for (const a of protocols.flatMap((p) => p.analyses)) if (!idByCode.has(a.testCode)) missing.set(a.testCode, a.kind);
  for (const [code, kind] of missing) {
    const created = await tx.labTestType.create({
      data: { tenantId, code, name: kind === "covid_legacy" ? `COVID test (${code.slice("COVID:".length)})` : code, groupName: IMPORT_GROUP, kind, active: false, sortOrder: 20_000 },
    });
    idByCode.set(code, created.id);
    report.testTypesCreated++;
  }
  return idByCode;
}

/** Biohem's own prices, only where the catalog has none yet (a price already entered in Mediva stays). */
async function fillMissingPrices(tx: TenantTx, report: BiohemImportReport) {
  for (const t of BIOHEM_TEST_TYPES) {
    const { count } = await tx.labTestType.updateMany({ where: { code: t.code, price: null }, data: { price: t.price.toFixed(2) } });
    report.pricesFilled += count;
  }
}

/** Existing patient with the same evidencioni broj, or a new one. */
async function upsertPatient(tx: TenantTx, tenantId: string, p: ImportedPatient, report: BiohemImportReport): Promise<string> {
  if (p.invalidNationalId) report.patients.invalidNationalIds++;
  if (p.patientNumber !== null) {
    const existing = await tx.patient.findFirst({ where: { patientNumber: p.patientNumber }, select: { id: true } });
    if (existing) {
      report.patients.alreadyThere++;
      return existing.id;
    }
  }
  const number = p.patientNumber ?? (await nextPatientNumber(tx, tenantId));
  const created = await tx.patient.create({
    data: {
      tenantId, patientNumber: number, firstName: p.firstName, lastName: p.lastName, searchName: buildSearchName(p.firstName, p.lastName),
      dateOfBirth: p.dateOfBirth, sex: p.sex, nationalId: p.nationalId, email: p.email, phone: p.phone, phoneDigits: phoneToDigits(p.phone),
      address: p.address, archivedAt: p.archived ? new Date() : null, ...(p.createdAt ? { createdAt: p.createdAt } : {}),
    },
  });
  report.patients.created++;
  if (p.archived) report.patients.archived++;
  return created.id;
}

async function nextPatientNumber(tx: TenantTx, tenantId: string): Promise<number> {
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO app."TenantCounter" ("tenantId", "key", "value") VALUES (${tenantId}::uuid, 'patient_number', 1)
    ON CONFLICT ("tenantId", "key") DO UPDATE SET "value" = "TenantCounter"."value" + 1
    RETURNING "value"`;
  return rows[0].value;
}

async function raisePatientCounter(tx: TenantTx, tenantId: string, lastUsed: number) {
  await tx.$executeRaw`
    INSERT INTO app."TenantCounter" ("tenantId", "key", "value") VALUES (${tenantId}::uuid, 'patient_number', ${lastUsed})
    ON CONFLICT ("tenantId", "key") DO UPDATE SET "value" = GREATEST("TenantCounter"."value", ${lastUsed})`;
}

async function createProtocol(
  tx: TenantTx,
  tenantId: string,
  p: ImportedProtocol & { number: number },
  refs: { patientId: string; locationId: string; testTypeIds: Map<string, string> },
  report: BiohemImportReport,
) {
  const active = p.analyses.filter((a) => !a.cancelled);
  const allRemoved = p.analyses.length > 0 && active.length === 0;
  const status = allRemoved ? "cancelled" : protocolStatusFor(p.analyses.map((a) => ({ doneAt: a.done ? (a.resultIssuedAt ?? p.createdAt) : null, cancelledAt: a.cancelled ? p.createdAt : null })));
  const issued = active.map((a) => a.resultIssuedAt).filter((d): d is Date => !!d);
  const protocol = await tx.labProtocol.create({
    data: {
      tenantId, locationId: refs.locationId, year: p.year, number: p.number, patientId: refs.patientId, diagnosis: p.diagnosis,
      isPregnant: p.isPregnant, status, legacyId: p.legacyId, createdAt: p.createdAt,
      completedAt: status === "completed" && issued.length ? new Date(Math.max(...issued.map((d) => d.getTime()))) : null,
      ...(allRemoved ? { cancelledAt: p.createdAt, cancelReason: ALL_ANALYSES_REMOVED } : {}),
    },
  });
  if (allRemoved) report.protocols.cancelled++;
  for (const [index, a] of p.analyses.entries()) {
    const analysis = await tx.labAnalysis.create({
      data: {
        tenantId, protocolId: protocol.id, testTypeId: refs.testTypeIds.get(a.testCode)!, price: a.price, sortOrder: index,
        sampledAt: a.sampledAt, result: a.result, comment: a.comment, directive: a.directive,
        doneAt: a.done ? (a.resultIssuedAt ?? p.createdAt) : null, resultIssuedAt: a.resultIssuedAt,
        cancelledAt: a.cancelled ? p.createdAt : null, cancelReason: a.cancelled ? "Obrisano u starom programu." : null,
        legacyData: a.legacyData ?? undefined, legacyId: a.legacyId, createdAt: p.createdAt,
      },
    });
    for (const [isoIndex, iso] of a.isolates.entries()) {
      const isolate = await tx.labIsolate.create({ data: { tenantId, analysisId: analysis.id, organismName: iso.organismName, colonyCount: iso.colonyCount, sortOrder: isoIndex } });
      if (iso.susceptibilities.length) {
        await tx.labSusceptibilityResult.createMany({ data: iso.susceptibilities.map((s) => ({ tenantId, isolateId: isolate.id, ...s })), skipDuplicates: true });
      }
    }
    report.analyses.created++;
    if (a.cancelled) report.analyses.cancelled++;
    if (a.kind === "covid_legacy") report.analyses.covid++;
  }
  report.protocols.created++;
}

/** Moves every protocol counter past the last imported number and past Biohem's own counter. */
async function raiseCounters(tx: TenantTx, input: BiohemImportInput, lastByKey: Map<string, number>, report: BiohemImportReport) {
  for (const [property, years] of Object.entries(input.data.protocolCounters)) {
    const locationId = input.locationsByLab[input.data.properties[property] ?? ""];
    if (!locationId) continue;
    for (const [year, next] of Object.entries(years)) {
      const key = `${locationId}:${year}`;
      lastByKey.set(key, Math.max(lastByKey.get(key) ?? 0, next - 1));
    }
  }
  const nameById = new Map(Object.entries(input.locationsByLab).map(([lab, id]) => [id, lab]));
  for (const [key, last] of lastByKey) {
    const [locationId, year] = key.split(":");
    await raiseProtocolCounter(tx, input.tenantId, locationId, Number(year), last);
    report.counters.push({ location: nameById.get(locationId) ?? locationId, year: Number(year), next: last + 1 });
  }
}

/**
 * Imports Biohem's patients, protocols, analyses and antibiograms into a laboratory. Safe to run again:
 * protocols already imported (same Firestore path) are skipped, patients are matched by evidencioni broj.
 */
export async function importBiohem(input: BiohemImportInput): Promise<BiohemImportReport> {
  const report = emptyReport(input.apply);
  const exportedAt = new Date(input.data.exportedAt);
  const db = tenantDb(input.tenantId);
  try {
    await db.$transaction(async (tx) => {
      const mapped = input.data.users.map((user) => ({
        patient: mapPatient(user),
        protocols: user.protocols.map((p) => mapProtocol(user, p, input.data.properties, { exportedAt, timezone: input.timezone })),
      }));
      const testTypeIds = await ensureTestTypes(tx, input.tenantId, mapped.flatMap((m) => m.protocols), report);
      await fillMissingPrices(tx, report);
      const lastByKey = new Map<string, number>();
      let maxPatientNumber = 0;
      for (const { patient, protocols } of mapped) {
        const patientId = await upsertPatient(tx, input.tenantId, patient, report);
        maxPatientNumber = Math.max(maxPatientNumber, patient.patientNumber ?? 0);
        for (const p of protocols) {
          if (await tx.labProtocol.findFirst({ where: { legacyId: p.legacyId }, select: { id: true } })) {
            report.protocols.alreadyThere++;
            continue;
          }
          const locationId = p.lab ? input.locationsByLab[p.lab] : undefined;
          if (!locationId) { report.protocols.withoutLocation++; continue; }
          if (p.number === null) { report.protocols.withoutNumber++; continue; }
          if (await tx.labProtocol.findFirst({ where: { locationId, year: p.year, number: p.number }, select: { id: true } })) {
            report.protocols.numberTaken++;
            continue;
          }
          await createProtocol(tx, input.tenantId, { ...p, number: p.number }, { patientId, locationId, testTypeIds }, report);
          const key = `${locationId}:${p.year}`;
          lastByKey.set(key, Math.max(lastByKey.get(key) ?? 0, p.number));
        }
      }
      if (maxPatientNumber > 0) await raisePatientCounter(tx, input.tenantId, maxPatientNumber);
      await raiseCounters(tx, input, lastByKey, report);
      if (!input.apply) throw new DryRunRollback();
    }, { timeout: TRANSACTION_TIMEOUT_MS, maxWait: 10_000 });
  } catch (e) {
    if (!(e instanceof DryRunRollback)) throw e;
    return report;
  }
  await auditSystem({
    action: "lab.biohem_imported", tenantId: input.tenantId, entityType: "Tenant", entityId: input.tenantId,
    metadata: { patients: report.patients.created, protocols: report.protocols.created, analyses: report.analyses.created },
  });
  return report;
}
