import { z } from "zod";
import { prisma } from "../db/client";
import { auditSystem } from "../audit";
import { AppError, notFound } from "../errors";
import { parseInput } from "../validate";
import type { PlatformContext } from "./platform";

/**
 * Requests from the public website (separate app). Platform-level data: a person's name and business contact,
 * never patient data. Only the website's server can submit (shared secret, see /api/public/leads).
 */
export const CLINIC_TYPES = ["dental", "general", "specialist", "physio", "lab", "other"] as const;

const text = (max: number) => z.string().trim().min(1).max(max);
const optional = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));

export const leadInputSchema = z.object({
  kind: z.enum(["demo_request", "early_access", "contact"]),
  name: text(120),
  email: z.string().trim().toLowerCase().pipe(z.email()).refine((v) => v.length <= 200),
  clinicName: optional(160),
  clinicType: z.enum(CLINIC_TYPES).optional().nullable().transform((v) => v ?? null),
  country: optional(80),
  message: optional(2000),
  locale: z.enum(["sr", "en"]),
  consentVersion: text(40),
  sourcePath: optional(200),
  ipHash: z.string().regex(/^[a-f0-9]{16,64}$/).optional().nullable().transform((v) => v ?? null),
});

/** Abuse limits (in addition to the website's own checks). */
export const LEAD_LIMITS = { perIpPerHour: 5, duplicateWindowMinutes: 10 };

export async function createLead(raw: unknown, now = new Date()) {
  const input = parseInput(leadInputSchema, raw);
  if (input.ipHash) {
    const recent = await prisma.lead.count({ where: { ipHash: input.ipHash, createdAt: { gte: new Date(+now - 3_600_000) } } });
    if (recent >= LEAD_LIMITS.perIpPerHour) throw new AppError("CONFLICT", "RATE_LIMITED");
  }
  // Same person submitting the same form twice in a short time → one lead (idempotent).
  const duplicate = await prisma.lead.findFirst({
    where: { email: input.email, kind: input.kind, createdAt: { gte: new Date(+now - LEAD_LIMITS.duplicateWindowMinutes * 60_000) } },
    select: { id: true },
  });
  if (duplicate) return { id: duplicate.id, duplicate: true };
  const lead = await prisma.lead.create({ data: { ...input } });
  // No personal data in the audit log — kind only.
  await auditSystem({ action: "platform.lead_received", entityType: "Lead", entityId: lead.id, metadata: { kind: input.kind } });
  return { id: lead.id, duplicate: false };
}

export async function listLeads(_p: PlatformContext, status?: "new" | "contacted" | "closed") {
  return prisma.lead.findMany({ where: status ? { status } : undefined, orderBy: { createdAt: "desc" }, take: 200 });
}

export async function setLeadStatus(p: PlatformContext, id: string, raw: unknown) {
  const { status, note } = parseInput(z.object({ status: z.enum(["new", "contacted", "closed"]), note: optional(1000) }), raw);
  const lead = await prisma.lead.findUnique({ where: { id }, select: { id: true } });
  if (!lead) throw notFound();
  await prisma.lead.update({ where: { id }, data: { status, ...(note !== null ? { note } : {}) } });
  await auditSystem({ action: "platform.lead_updated", actorUserId: p.userId, entityType: "Lead", entityId: id, metadata: { status }, ip: p.ip, userAgent: p.userAgent });
}

/**
 * Retention promised in the website privacy policy: a website request is deleted 24 months after its last
 * change (last contact). Runs from the daily cron. Returns how many were deleted (no personal data logged).
 */
export const LEAD_RETENTION_MONTHS = 24;

export async function purgeExpiredLeads(now = new Date()) {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - LEAD_RETENTION_MONTHS);
  const { count } = await prisma.lead.deleteMany({ where: { updatedAt: { lt: cutoff } } });
  if (count > 0) await auditSystem({ action: "platform.leads_purged", entityType: "Lead", metadata: { count, retentionMonths: LEAD_RETENTION_MONTHS } });
  return count;
}
