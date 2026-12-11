import { prisma } from "../../db/client";
import { assertPermission, type TenantContext } from "../../auth/context";

const LIMIT = 50;

/** Who did what on one protocol, newest first (from the audit log; no patient data is stored there). */
export async function getLabProtocolHistory(ctx: TenantContext, protocolId: string) {
  assertPermission(ctx, "lab.read");
  const entries = await prisma.auditLog.findMany({
    where: { tenantId: ctx.tenantId, entityType: "LabProtocol", entityId: protocolId },
    orderBy: { createdAt: "desc" },
    take: LIMIT,
    select: { id: true, action: true, createdAt: true, actorUserId: true },
  });
  const actorIds = [...new Set(entries.map((e) => e.actorUserId).filter((id): id is string => !!id))];
  const users = actorIds.length ? await prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, fullName: true } }) : [];
  const nameById = new Map(users.map((u) => [u.id, u.fullName]));
  return entries.map((e) => ({ id: e.id, action: e.action, at: e.createdAt, actor: e.actorUserId ? (nameById.get(e.actorUserId) ?? "—") : "Sistem" }));
}
