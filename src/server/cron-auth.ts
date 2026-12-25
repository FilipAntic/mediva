import { timingSafeEqual } from "node:crypto";

/**
 * Vercel Cron sends "Authorization: Bearer $CRON_SECRET". Without a configured secret no cron endpoint runs.
 */
export function isAuthorizedCronRequest(authorizationHeader: string | null, secret: string | undefined): boolean {
  if (!secret) return false;
  const actual = Buffer.from(authorizationHeader ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
