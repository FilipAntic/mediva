import { timingSafeEqual } from "node:crypto";

/** Minimum length of a shared server-to-server secret; shorter (or missing) secrets authorize nothing. */
export const MIN_SHARED_SECRET_LENGTH = 32;

/** Constant-time check of "Authorization: Bearer <secret>" for server-to-server endpoints. */
export function isBearerAuthorized(authorizationHeader: string | null, secret: string | undefined | null): boolean {
  if (!secret || secret.length < MIN_SHARED_SECRET_LENGTH) return false;
  const received = Buffer.from(authorizationHeader ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return received.length === expected.length && timingSafeEqual(received, expected);
}
