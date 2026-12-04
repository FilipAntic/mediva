import { Prisma } from "@prisma/client";
import { prisma } from "../db/client";
import { AppError } from "../errors";
import { trackEvent } from "../analytics";
import { LIMIT_LABELS, type LimitKey } from "../plans";
import type { TenantContext } from "../auth/context";
import type { TenantTx } from "../db/tenant-db";

/**
 * Plan usage and quota enforcement. Quotas block only NEW usage; existing data is never touched.
 * Counting rules:
 *  - users: memberships that are active or invited (disabled staff don't count)
 *  - patients: patients that are not archived (archiving frees capacity; records stay)
 *  - locations: active locations
 *  - storageMb: all stored documents (archived ones too) plus website photos
 *  - sitePhotos: website gallery photos (cover and dentist photos don't count); an upload that was started but
 *    not finished stops counting after an hour
 *  - aiMinutesPerMonth: completed transcriptions since the 1st of the current month (UTC)
 */
export interface Usage {
  users: number;
  dentists: number;
  patients: number;
  locations: number;
  storageMb: number;
  aiMinutesPerMonth: number;
  sitePhotos: number;
}

const ABANDONED_UPLOAD_MS = 3_600_000;

/** Base client or any transaction client (tenant-scoped ones included — same runtime API). */
type Db = Prisma.TransactionClient;
type AnyDb = Db | TenantTx | typeof prisma;

const monthStartUtc = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

async function count(db: Db, tenantId: string, key: LimitKey, now: Date): Promise<number> {
  switch (key) {
    case "users":
      return db.membership.count({ where: { tenantId, status: { in: ["active", "invited"] } } });
    case "dentists":
      return db.provider.count({ where: { tenantId, active: true } });
    case "patients":
      return db.patient.count({ where: { tenantId, archivedAt: null } });
    case "locations":
      return db.location.count({ where: { tenantId, active: true } });
    case "storageMb": {
      const [documents, photos] = await Promise.all([
        db.medicalDocument.aggregate({ where: { tenantId }, _sum: { sizeBytes: true } }),
        db.sitePhoto.aggregate({ where: { tenantId }, _sum: { sizeBytes: true } }),
      ]);
      return ((documents._sum.sizeBytes ?? 0) + (photos._sum.sizeBytes ?? 0)) / (1024 * 1024);
    }
    case "sitePhotos":
      return db.sitePhoto.count({
        where: { tenantId, kind: "gallery", OR: [{ status: "ready" }, { createdAt: { gte: new Date(now.getTime() - ABANDONED_UPLOAD_MS) } }] },
      });
    case "aiMinutesPerMonth": {
      const r = await db.aITranscription.aggregate({
        where: { tenantId, status: "completed", createdAt: { gte: monthStartUtc(now) } },
        _sum: { durationSec: true },
      });
      return (r._sum.durationSec ?? 0) / 60;
    }
  }
}

export async function getUsage(tenantId: string, now = new Date()): Promise<Usage> {
  const [users, dentists, patients, locations, storageMb, aiMinutesPerMonth, sitePhotos] = await Promise.all(
    (["users", "dentists", "patients", "locations", "storageMb", "aiMinutesPerMonth", "sitePhotos"] as const).map((k) => count(prisma, tenantId, k, now)),
  );
  return { users, dentists, patients, locations, storageMb, aiMinutesPerMonth, sitePhotos };
}

export function planLimitError(limit: LimitKey, max: number, plan?: string) {
  return new AppError("PLAN_LIMIT", `Dostigli ste ograničenje paketa: ${LIMIT_LABELS[limit].toLowerCase()} (${max}).`, undefined, { limit, max, plan });
}

/**
 * Throw PLAN_LIMIT if adding `amount` would exceed the clinic's limit. Pass the transaction that performs the
 * insert: a per-clinic advisory lock serialises concurrent requests, so two parallel calls can't both slip in.
 */
export async function assertWithinLimit(anyTx: AnyDb, ctx: TenantContext, limit: LimitKey, amount = 1, now = new Date()) {
  const max = ctx.limits[limit];
  if (max === null || max === undefined) return;
  const tx = anyTx as Db;
  if (anyTx !== prisma) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${ctx.tenantId}:${limit}`}, 0))`;
  }
  const used = await count(tx, ctx.tenantId, limit, now);
  if (used + amount > max + 1e-9) {
    // Outside the (rolled back) transaction, so the event survives.
    void trackEvent("free_limit_reached", { tenantId: ctx.tenantId, userId: ctx.userId, props: { limit, plan: ctx.plan } });
    throw planLimitError(limit, max, ctx.plan);
  }
}
