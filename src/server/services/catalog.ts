import { tenantDb } from "../db/tenant-db";
import { assertPermission, can, type TenantContext } from "../auth/context";
import { audit } from "../audit";
import { forbidden, notFound, validationError } from "../errors";
import { parseInput } from "../validate";
import { procedureSchema } from "@/lib/validation";

/** Procedure catalog. Readable for clinical staff (forms) and catalog managers. */
export async function listProcedures(ctx: TenantContext, opts: { activeOnly?: boolean } = {}) {
  if (!can(ctx, "clinical.read") && !can(ctx, "catalog.configure") && !can(ctx, "finance.read")) throw forbidden();
  return tenantDb(ctx.tenantId).procedure.findMany({
    where: opts.activeOnly ? { active: true } : undefined,
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
}

export async function saveProcedure(ctx: TenantContext, id: string | null, raw: unknown) {
  assertPermission(ctx, "catalog.configure");
  const input = parseInput(procedureSchema, raw);
  const db = tenantDb(ctx.tenantId);
  try {
    const p = await db.$transaction(async (tx) => {
      const saved = id
        ? await tx.procedure.update({ where: { id }, data: input })
        : await tx.procedure.create({ data: { ...input, tenantId: ctx.tenantId } });
      await audit(ctx, { action: "catalog.procedure_saved", entityType: "Procedure", entityId: saved.id }, tx);
      return saved;
    });
    return p;
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P2002") throw validationError({ name: "Procedura sa ovim nazivom već postoji." });
    if (code === "P2025") throw notFound();
    throw e;
  }
}
