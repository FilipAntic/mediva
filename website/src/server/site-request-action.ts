"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { hashVisitorIp } from "./ip-hash";
import { sendSiteRequest, type SiteRequestResult } from "./sites-api";

export type SiteRequestState = { status: "idle" } | { status: SiteRequestResult; fields?: string[] };

const requestSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^\+?[0-9 ()/-]{6,20}$/),
  preferredTime: z.enum(["", "morning", "afternoon", "any"]).default(""),
});

/** "Zatražite termin" on a clinic site. Success is reported only when the clinic app confirms it stored the request. */
export async function submitSiteRequest(slug: string, _prev: SiteRequestState, fd: FormData): Promise<SiteRequestState> {
  // Honeypot: humans never fill this hidden field; bots get a neutral answer and nothing is stored.
  if (String(fd.get("website") ?? "").trim() !== "") return { status: "sent" };
  const parsed = requestSchema.safeParse({ name: fd.get("name"), phone: fd.get("phone"), preferredTime: fd.get("preferredTime") ?? "" });
  if (!parsed.success) return { status: "invalid", fields: [...new Set(parsed.error.issues.map((i) => String(i.path[0])))] };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip");
  const result = await sendSiteRequest(slug, { ...parsed.data, ipHash: hashVisitorIp(ip ?? null) });
  return { status: result };
}
