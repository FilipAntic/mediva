import { createHash } from "node:crypto";

/** Salted SHA-256 of a visitor IP, for rate limiting only. The IP itself is never sent or stored. */
export function hashVisitorIp(ip: string | null): string | null {
  if (!ip) return null;
  const salt = process.env.LEADS_IP_SALT ?? process.env.LEADS_API_SECRET ?? "medora-dev";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}
