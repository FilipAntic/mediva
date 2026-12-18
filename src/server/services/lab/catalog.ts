import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { tenantDb } from "../../db/tenant-db";
import { assertPermission, type TenantContext } from "../../auth/context";
import { audit } from "../../audit";
import { notFound, validationError } from "../../errors";
import { parseInput } from "../../validate";
import {
  labAntibioticSchema, labCatalogActiveSchema, labCommentSchema, labOrganismSchema, labResultFooterSchema, labTestTypeSchema,
} from "@/lib/validation";
import { BIOHEM_ANTIBIOTIC_GROUPS, BIOHEM_COMMENTS, BIOHEM_ORGANISMS, BIOHEM_TEST_TYPES } from "@/lib/lab/biohem-catalog";

/**
 * Fills the catalogs of a new laboratory (inside the transaction that creates the lab). Names come from Biohem's
 * catalog, but never its prices: every laboratory enters its own.
 */
export async function seedLabCatalog(tx: Prisma.TransactionClient, tenantId: string): Promise<void> {
  await tx.labTestType.createMany({
    data: BIOHEM_TEST_TYPES.map((t, index) => ({
      tenantId, code: t.code, name: t.name, groupName: t.groupName, price: null, active: t.active, sortOrder: index,
    })),
  });
  await tx.labOrganism.createMany({ data: BIOHEM_ORGANISMS.map((name, index) => ({ tenantId, name, sortOrder: index })) });
  await tx.labAntibiotic.createMany({
    data: BIOHEM_ANTIBIOTIC_GROUPS.flatMap((g) => g.antibiotics.map((name) => ({ tenantId, name, groupName: g.groupName })))
      .map((a, index) => ({ ...a, sortOrder: index })),
  });
  const testTypes = await tx.labTestType.findMany({ where: { tenantId }, select: { id: true, code: true } });
  const idByCode = new Map(testTypes.map((t) => [t.code, t.id]));
  await tx.labCommentTemplate.createMany({
    data: BIOHEM_COMMENTS.flatMap((c) => c.texts.map((text, index) => ({ tenantId, testTypeId: idByCode.get(c.testCode) ?? null, text, sortOrder: index }))),
  });
}

/** All catalogs, inactive entries included (the settings screen shows them greyed out). */
export async function getLabCatalog(ctx: TenantContext) {
  assertPermission(ctx, "lab.read");
  const db = tenantDb(ctx.tenantId);
  const [testTypes, organisms, antibiotics, comments] = await Promise.all([
    db.labTestType.findMany({ where: { kind: "culture" }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.labOrganism.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.labAntibiotic.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.labCommentTemplate.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
  ]);
  return { testTypes, organisms, antibiotics, comments };
}

function rethrowDuplicate(e: unknown, field: string, message: string): never {
  if ((e as { code?: string }).code === "P2002") throw validationError({ [field]: message });
  if ((e as { code?: string }).code === "P2025") throw notFound();
  throw e;
}

export async function saveLabTestType(ctx: TenantContext, id: string | null, raw: unknown) {
  assertPermission(ctx, "lab.catalog");
  const input = parseInput(labTestTypeSchema, raw);
  try {
    return await tenantDb(ctx.tenantId).$transaction(async (tx) => {
      const saved = id
        ? await tx.labTestType.update({ where: { id }, data: input })
        : await tx.labTestType.create({ data: { ...input, tenantId: ctx.tenantId, code: `M:${randomUUID()}`, sortOrder: 10_000 } });
      await audit(ctx, { action: "lab.catalog_changed", entityType: "LabTestType", entityId: saved.id }, tx);
      return saved;
    });
  } catch (e) {
    rethrowDuplicate(e, "name", "Analiza već postoji.");
  }
}

export async function addLabOrganism(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "lab.catalog");
  const { name } = parseInput(labOrganismSchema, raw);
  try {
    return await tenantDb(ctx.tenantId).$transaction(async (tx) => {
      const saved = await tx.labOrganism.create({ data: { tenantId: ctx.tenantId, name, sortOrder: 10_000 } });
      await audit(ctx, { action: "lab.catalog_changed", entityType: "LabOrganism", entityId: saved.id }, tx);
      return saved;
    });
  } catch (e) {
    rethrowDuplicate(e, "name", "Bakterija sa ovim nazivom već postoji.");
  }
}

export async function addLabAntibiotic(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "lab.catalog");
  const input = parseInput(labAntibioticSchema, raw);
  try {
    return await tenantDb(ctx.tenantId).$transaction(async (tx) => {
      const saved = await tx.labAntibiotic.create({ data: { tenantId: ctx.tenantId, ...input, sortOrder: 10_000 } });
      await audit(ctx, { action: "lab.catalog_changed", entityType: "LabAntibiotic", entityId: saved.id }, tx);
      return saved;
    });
  } catch (e) {
    rethrowDuplicate(e, "name", "Antibiotik sa ovim nazivom već postoji.");
  }
}

export async function addLabComment(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "lab.catalog");
  const input = parseInput(labCommentSchema, raw);
  const db = tenantDb(ctx.tenantId);
  if (input.testTypeId && !(await db.labTestType.findUnique({ where: { id: input.testTypeId }, select: { id: true } }))) {
    throw validationError({ testTypeId: "Analiza nije pronađena." });
  }
  return db.$transaction(async (tx) => {
    const saved = await tx.labCommentTemplate.create({ data: { tenantId: ctx.tenantId, ...input, sortOrder: 10_000 } });
    await audit(ctx, { action: "lab.catalog_changed", entityType: "LabCommentTemplate", entityId: saved.id }, tx);
    return saved;
  });
}

/** Catalog entries are switched off, never deleted: old results and protocols still name them. */
export async function setLabCatalogItemActive(ctx: TenantContext, id: string, raw: unknown) {
  assertPermission(ctx, "lab.catalog");
  const { kind, active } = parseInput(labCatalogActiveSchema, raw);
  await tenantDb(ctx.tenantId).$transaction(async (tx) => {
    const where = { id };
    const data = { active };
    const result =
      kind === "testType" ? await tx.labTestType.updateMany({ where: { ...where, kind: "culture" }, data })
      : kind === "organism" ? await tx.labOrganism.updateMany({ where, data })
      : kind === "antibiotic" ? await tx.labAntibiotic.updateMany({ where, data })
      : await tx.labCommentTemplate.updateMany({ where, data });
    if (result.count === 0) throw notFound();
    await audit(ctx, { action: "lab.catalog_changed", entityType: kind, entityId: id, metadata: { active } }, tx);
  });
}

/** The text printed under every result (who verifies results, validity note). */
export async function saveLabResultFooter(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "lab.catalog");
  const { footer } = parseInput(labResultFooterSchema, raw);
  await tenantDb(ctx.tenantId).$transaction(async (tx) => {
    await tx.tenantSettings.update({ where: { tenantId: ctx.tenantId }, data: { labResultFooter: footer } });
    await audit(ctx, { action: "lab.settings_saved", entityType: "TenantSettings", entityId: ctx.tenantId }, tx);
  });
}

export async function getLabResultFooter(ctx: TenantContext): Promise<string | null> {
  assertPermission(ctx, "lab.read");
  const settings = await tenantDb(ctx.tenantId).tenantSettings.findUnique({ where: { tenantId: ctx.tenantId }, select: { labResultFooter: true } });
  return settings?.labResultFooter ?? null;
}
