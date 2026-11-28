import { prisma } from "../db/client";
import { tenantDb } from "../db/tenant-db";
import { assertPermission, type TenantContext } from "../auth/context";

export async function listAuditLog(ctx: TenantContext, opts: { page?: number; entityType?: string; entityId?: string } = {}) {
  assertPermission(ctx, "audit.read");
  const page = Math.max(1, Math.min(10000, Math.floor(opts.page ?? 1)));
  const pageSize = 50;
  const db = tenantDb(ctx.tenantId);
  const where = { entityType: opts.entityType, entityId: opts.entityId };
  const [total, rows] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
  ]);
  const actorIds = [...new Set(rows.map((r) => r.actorUserId).filter((x): x is string => !!x))];
  const actors = await prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, fullName: true } });
  const names = new Map(actors.map((a) => [a.id, a.fullName]));
  return {
    items: rows.map((r) => ({ ...r, actorName: r.actorUserId ? (names.get(r.actorUserId) ?? "—") : "Sistem" })),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}
