import type { FollowUpKind, FollowUpPriority } from "@prisma/client";
import { tenantDb } from "../../db/tenant-db";
import { auditSystem } from "../../audit";
import { addDays, addMonthsKeepDay, formatDate, todayIn, utcToZoned } from "@/lib/dates";
import { formatMoney, fromPara, toPara } from "@/lib/money";
import { prisma } from "../../db/client";
import { activeModules } from "../../modules";
import { subscriptionEntitlements } from "../../plans";

/**
 * Rule-based follow-up engine (deterministic, idempotent). Runs per clinic from the daily cron job and,
 * throttled, when staff open the follow-up inbox.
 *
 * Rules (non-clinical reasons only — tasks are worked by reception):
 *  - missed_appointment   no-show in the last 30 days, nothing booked since
 *  - cancelled_appointment cancelled in the last 30 days, nothing booked since
 *  - follow_up_due        dentist's follow-up date from a signed note is within lead days or past, nothing booked
 *  - incomplete_plan      active plan with open items, nothing booked, no activity for 14 days
 *  - recall_due           last visit older than the clinic's recall interval, nothing booked —
 *                         SKIPPED when a dentist follow-up date exists (the dentist's date has priority)
 *  - unpaid_balance       positive balance, last charge older than 14 days
 * Open system tasks close automatically when their condition no longer holds (e.g. the patient booked).
 */

const ACTIVE = ["scheduled", "confirmed", "arrived", "in_progress"] as const;
const OPEN_STATUSES = ["pending", "assigned", "contacted"] as const;
const LOOKBACK_DAYS = 30;
const PLAN_IDLE_DAYS = 14;
const BALANCE_GRACE_DAYS = 14;
const DAY_MS = 86_400_000;

export interface Candidate {
  sourceKey: string;
  kind: Exclude<FollowUpKind, "manual">;
  patientId: string;
  appointmentId?: string;
  planId?: string;
  reason: string;
  priority: FollowUpPriority;
  dueDate: string; // YYYY-MM-DD
}

export interface EngineResult {
  created: number;
  updated: number;
  resolved: number;
}

const dateOnly = (d: string) => new Date(`${d}T00:00:00Z`);

export async function generateFollowUps(tenantId: string, now = new Date()): Promise<EngineResult> {
  // Module switches: no follow-up module → nothing to do; rules that need a switched-off module are skipped,
  // and their open tasks are left untouched (never "auto-resolved" just because the data is not looked at).
  const [tenant, moduleRows, sub] = await Promise.all([
    prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { vertical: true } }),
    prisma.tenantModule.findMany({ where: { tenantId } }),
    prisma.subscription.findUnique({ where: { tenantId } }),
  ]);
  const modules = activeModules(tenant.vertical, moduleRows, subscriptionEntitlements(sub).modules);
  if (!modules.has("followup")) return { created: 0, updated: 0, resolved: 0 };
  const useClinical = modules.has("clinical");
  const useFinance = modules.has("finance");
  const db = tenantDb(tenantId);
  const settings = await db.tenantSettings.findUniqueOrThrow({ where: { tenantId } });
  const tz = settings.timezone;
  const today = todayIn(tz, now);
  const fmt = (d: Date) => formatDate(d, tz);

  // Patients who already have something booked in the future → nothing to chase.
  const future = await db.appointment.findMany({
    where: { startsAt: { gte: now }, status: { in: [...ACTIVE] } },
    select: { patientId: true },
  });
  const booked = new Set(future.map((a) => a.patientId));

  // Latest attended appointment / visit per patient (for "came back since" checks and recall).
  const [lastAttended, lastVisit] = await Promise.all([
    db.appointment.groupBy({ by: ["patientId"], where: { status: { in: ["arrived", "in_progress", "completed"] } }, _max: { startsAt: true } }),
    db.visit.groupBy({ by: ["patientId"], _max: { startedAt: true } }),
  ]);
  const lastSeen = new Map<string, Date>();
  for (const r of lastAttended) if (r._max.startsAt) lastSeen.set(r.patientId, r._max.startsAt);
  for (const r of lastVisit) {
    const d = r._max.startedAt;
    if (d && (!lastSeen.get(r.patientId) || d > lastSeen.get(r.patientId)!)) lastSeen.set(r.patientId, d);
  }
  const cameBackAfter = (patientId: string, after: Date) => {
    const seen = lastSeen.get(patientId);
    return !!seen && seen > after;
  };

  const archived = new Set(
    (await db.patient.findMany({ where: { archivedAt: { not: null } }, select: { id: true } })).map((p) => p.id),
  );
  const candidates: Candidate[] = [];
  const eligible = (patientId: string) => !archived.has(patientId) && !booked.has(patientId);

  // 1+2) Missed and cancelled appointments
  const recent = await db.appointment.findMany({
    where: { status: { in: ["no_show", "cancelled"] }, startsAt: { gte: new Date(now.getTime() - LOOKBACK_DAYS * DAY_MS) } },
    select: { id: true, patientId: true, status: true, startsAt: true, statusChangedAt: true },
  });
  for (const a of recent) {
    if (!eligible(a.patientId) || cameBackAfter(a.patientId, a.startsAt)) continue;
    const missed = a.status === "no_show";
    const happened = utcToZoned(a.statusChangedAt ?? a.startsAt, tz).date;
    candidates.push({
      sourceKey: `appt:${a.id}`,
      kind: missed ? "missed_appointment" : "cancelled_appointment",
      patientId: a.patientId,
      appointmentId: a.id,
      reason: missed
        ? `Nije došao na termin ${fmt(a.startsAt)} u ${utcToZoned(a.startsAt, tz).time}`
        : `Otkazan termin ${fmt(a.startsAt)} — nije zakazan novi`,
      priority: missed ? "high" : "normal",
      dueDate: happened > today ? today : happened,
    });
  }

  // 3) Dentist-defined follow-up dates (from the CURRENT version of signed notes)
  const notes = !useClinical ? [] : await db.clinicalNote.findMany({
    where: { status: "signed", versions: { some: { followUpDate: { gte: dateOnly(addDays(today, -180)) } } } },
    select: { id: true, patientId: true, visit: { select: { startedAt: true } }, versions: { select: { version: true, followUpDate: true }, orderBy: { version: "desc" }, take: 1 } },
  });
  const dentistDated = new Set<string>(); // patients with a dentist follow-up after their last visit
  for (const n of notes) {
    const fu = n.versions[0]?.followUpDate;
    if (!fu) continue;
    const fuDate = fu.toISOString().slice(0, 10);
    if (!cameBackAfter(n.patientId, n.visit.startedAt)) dentistDated.add(n.patientId);
    if (!eligible(n.patientId) || cameBackAfter(n.patientId, n.visit.startedAt)) continue;
    if (addDays(fuDate, -settings.followUpLeadDays) > today) continue; // not yet
    candidates.push({
      sourceKey: `note:${n.id}`,
      kind: "follow_up_due",
      patientId: n.patientId,
      reason: `Kontrola po preporuci doktora do ${fmt(fu)}`,
      priority: fuDate < today ? "high" : "normal",
      dueDate: fuDate,
    });
  }

  // 4) Incomplete treatment plans
  const plans = !useClinical ? [] : await db.treatmentPlan.findMany({
    where: { status: "active", items: { some: { status: { in: ["planned", "in_progress", "postponed"] } } } },
    select: {
      id: true, patientId: true, updatedAt: true,
      items: { select: { status: true, priority: true, updatedAt: true, treatments: { select: { performedAt: true }, orderBy: { performedAt: "desc" }, take: 1 } } },
    },
  });
  for (const p of plans) {
    if (!eligible(p.patientId)) continue;
    const open = p.items.filter((i) => ["planned", "in_progress", "postponed"].includes(i.status));
    const lastActivity = Math.max(
      p.updatedAt.getTime(),
      ...p.items.map((i) => i.updatedAt.getTime()),
      ...p.items.flatMap((i) => i.treatments.map((t) => t.performedAt.getTime())),
    );
    if (now.getTime() - lastActivity < PLAN_IDLE_DAYS * DAY_MS) continue;
    candidates.push({
      sourceKey: `plan:${p.id}`,
      kind: "incomplete_plan",
      patientId: p.patientId,
      planId: p.id,
      reason: `Nezavršen plan terapije (${open.length} ${open.length === 1 ? "otvorena stavka" : "otvorenih stavki"}) — nema zakazanog termina`,
      priority: open.some((i) => i.priority === "high") ? "high" : "normal",
      dueDate: today,
    });
  }

  // 5) Generic recall — only when the dentist has not set a follow-up date (dentist's date has priority)
  for (const [patientId, seen] of lastSeen) {
    if (!eligible(patientId) || dentistDated.has(patientId)) continue;
    const seenDate = utcToZoned(seen, tz).date;
    const due = addMonthsKeepDay(seenDate, settings.recallIntervalMonths);
    if (due > today) continue;
    candidates.push({
      sourceKey: `recall:${patientId}:${seenDate}`,
      kind: "recall_due",
      patientId,
      reason: `Redovna kontrola — poslednja poseta ${fmt(seen)} (više od ${settings.recallIntervalMonths} meseci)`,
      priority: "low",
      dueDate: due,
    });
  }

  // 6) Unpaid balances
  const [charges, payments] = !useFinance ? [[], []] : await Promise.all([
    db.treatment.groupBy({ by: ["patientId"], where: { voidedAt: null }, _sum: { price: true }, _max: { performedAt: true } }),
    db.payment.groupBy({ by: ["patientId"], where: { voidedAt: null }, _sum: { amount: true } }),
  ]);
  const paid = new Map(payments.map((p) => [p.patientId, toPara(p._sum.amount)]));
  const balances = new Map<string, bigint>();
  for (const c of charges) {
    const balance = toPara(c._sum.price) - (paid.get(c.patientId) ?? BigInt(0));
    balances.set(c.patientId, balance);
    const lastCharge = c._max.performedAt;
    if (balance <= BigInt(0) || !lastCharge || archived.has(c.patientId)) continue;
    if (now.getTime() - lastCharge.getTime() < BALANCE_GRACE_DAYS * DAY_MS) continue;
    candidates.push({
      sourceKey: `balance:${c.patientId}:${utcToZoned(lastCharge, tz).date}`,
      kind: "unpaid_balance",
      patientId: c.patientId,
      reason: `Neizmireno dugovanje ${formatMoney(fromPara(balance))}`,
      priority: "normal",
      dueDate: today,
    });
  }

  // ── Persist: create new, refresh open ones, never resurrect closed ones ─────────────
  let created = 0;
  let updated = 0;
  const existing = await db.followUpTask.findMany({ where: { sourceKey: { in: candidates.map((c) => c.sourceKey) } } });
  const byKey = new Map(existing.map((t) => [t.sourceKey!, t]));
  for (const c of candidates) {
    const t = byKey.get(c.sourceKey);
    if (!t) {
      await db.followUpTask.create({
        data: {
          tenantId, patientId: c.patientId, kind: c.kind, sourceKey: c.sourceKey, appointmentId: c.appointmentId ?? null,
          planId: c.planId ?? null, reason: c.reason, priority: c.priority, dueDate: dateOnly(c.dueDate),
        },
      });
      created++;
    } else if ((OPEN_STATUSES as readonly string[]).includes(t.status) && (t.reason !== c.reason || t.priority !== c.priority || t.dueDate.toISOString().slice(0, 10) !== c.dueDate)) {
      await db.followUpTask.update({ where: { id: t.id }, data: { reason: c.reason, priority: c.priority, dueDate: dateOnly(c.dueDate) } });
      updated++;
    }
  }

  // ── Auto-resolve open system tasks whose condition no longer holds ──────────────────
  let resolved = 0;
  const open = await db.followUpTask.findMany({ where: { status: { in: [...OPEN_STATUSES] }, kind: { not: "manual" } } });
  const activePlans = new Set(plans.filter((p) => p.items.some((i) => ["planned", "in_progress", "postponed"].includes(i.status))).map((p) => p.id));
  for (const t of open) {
    let outcome: { status: "rescheduled" | "completed" | "dismissed"; note: string } | null = null;
    if (archived.has(t.patientId)) outcome = { status: "dismissed", note: "Automatski zatvoreno: pacijent je arhiviran." };
    else if (t.kind === "unpaid_balance") {
      if (useFinance && (balances.get(t.patientId) ?? BigInt(0)) <= BigInt(0)) outcome = { status: "completed", note: "Automatski zatvoreno: dugovanje je izmireno." };
    } else if (booked.has(t.patientId) || cameBackAfter(t.patientId, t.createdAt)) {
      outcome = { status: "rescheduled", note: "Automatski zatvoreno: pacijent ima zakazan termin ili je došao." };
    } else if (t.kind === "incomplete_plan" && useClinical && t.planId && !activePlans.has(t.planId)) {
      outcome = { status: "completed", note: "Automatski zatvoreno: plan terapije više nema otvorenih stavki." };
    }
    if (outcome) {
      await db.followUpTask.update({
        where: { id: t.id },
        data: { status: outcome.status, resolutionNote: outcome.note, autoResolved: true, resolvedAt: now, statusChangedAt: now },
      });
      resolved++;
    }
  }

  await db.tenantSettings.update({ where: { tenantId }, data: { followUpLastRunAt: now } });
  if (created || resolved) {
    await auditSystem({ action: "followup.generated", tenantId, entityType: "Tenant", entityId: tenantId, metadata: { created, updated, resolved } });
  }
  return { created, updated, resolved };
}

/** Run the engine if it has not run in the last `maxAgeMinutes` (used when staff open the inbox). */
export async function ensureFollowUpsFresh(tenantId: string, maxAgeMinutes = 10, now = new Date()) {
  const s = await tenantDb(tenantId).tenantSettings.findUnique({ where: { tenantId }, select: { followUpLastRunAt: true } });
  if (s?.followUpLastRunAt && now.getTime() - s.followUpLastRunAt.getTime() < maxAgeMinutes * 60_000) return null;
  return generateFollowUps(tenantId, now);
}
