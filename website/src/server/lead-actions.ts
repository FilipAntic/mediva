"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { fieldErrors, leadSchemas, type LeadFormKind, type LeadFormState } from "@/lib/lead-schema";
import { LEGAL_UPDATED } from "@/content/legal";

/**
 * Website form submission (server action). Delivery: POST to the clinic app's /api/public/leads, server-to-server,
 * with a shared secret. Without LEADS_API_URL / LEADS_API_SECRET the form runs in an explicit development mode and
 * NEVER reports success. Spam protection: honeypot field, minimum fill time, per-instance rate limit (the app also
 * rate-limits per hashed IP across instances).
 */
const KIND_MAP: Record<LeadFormKind, "demo_request" | "contact" | "early_access"> = { demo: "demo_request", contact: "contact", early: "early_access" };
const MIN_FILL_MS = 2500;
const recent = new Map<string, number[]>(); // ipHash → timestamps (best effort, per server instance)

function ipHash(ip: string | null) {
  if (!ip) return null;
  const salt = process.env.LEADS_IP_SALT ?? process.env.LEADS_API_SECRET ?? "medora-dev";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

export async function submitLead(kind: LeadFormKind, _prev: LeadFormState, fd: FormData): Promise<LeadFormState> {
  // Honeypot: humans never see or fill this field. Pretend success to bots without storing anything.
  if (String(fd.get("website") ?? "").trim() !== "") return { status: "success" };
  // Duration measured in the browser (start: first focus, end: submit) — independent of clock differences.
  const elapsed = Number(fd.get("elapsed") ?? 0);
  if (!Number.isFinite(elapsed) || elapsed < MIN_FILL_MS) return { status: "error", reason: "tooFast" };

  const raw = Object.fromEntries([...fd.entries()].filter(([k]) => !k.startsWith("$ACTION") && k !== "website" && k !== "elapsed"));
  const parsed = leadSchemas[kind].safeParse(raw);
  if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error) };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip");
  const hash = ipHash(ip ?? null);
  if (hash) {
    const now = Date.now();
    const list = (recent.get(hash) ?? []).filter((t) => now - t < 3_600_000);
    if (list.length >= 5) return { status: "error", reason: "rateLimited" };
    list.push(now);
    recent.set(hash, list);
  }

  const url = process.env.LEADS_API_URL;
  const secret = process.env.LEADS_API_SECRET;
  if (!url || !secret) return { status: "dev" };

  const data = parsed.data as Record<string, string | undefined>;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify({
        kind: KIND_MAP[kind],
        name: data.name,
        email: data.email,
        clinicName: data.clinicName,
        clinicType: data.clinicType,
        country: data.country,
        message: data.message,
        locale: await getLocale(),
        consentVersion: LEGAL_UPDATED.toISOString().slice(0, 10),
        sourcePath: h.get("referer") ? new URL(h.get("referer")!).pathname.slice(0, 200) : undefined,
        ipHash: hash,
      }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (res.status === 429) return { status: "error", reason: "rateLimited" };
    if (!res.ok) {
      console.error("[lead] delivery failed", { status: res.status });
      return { status: "error", reason: "server" };
    }
    return { status: "success" };
  } catch (e) {
    console.error("[lead] delivery error", { name: (e as Error).name });
    return { status: "error", reason: "server" };
  }
}
