import { timingSafeEqual } from "node:crypto";
import { AppError } from "../errors";

/**
 * CSRF protection for the Google connect flow. Before sending the doctor to Google, a random nonce goes into a
 * short-lived httpOnly cookie (together with the clinic) and into Google's `state` parameter. The callback
 * accepts Google's answer only if both match and the doctor is still working in the same clinic.
 */
export const CONNECT_STATE_COOKIE = "mf_google_connect";
export const CONNECT_STATE_MAX_AGE_SECONDS = 10 * 60;
/** The cookie is only sent to the two Google routes. */
export const CONNECT_STATE_COOKIE_PATH = "/api/google";
export const GOOGLE_CALLBACK_PATH = "/api/google/callback";
/** Doctors usually have no settings permissions, so the result is shown on their calendar. */
export const GOOGLE_CONNECT_RETURN_PATH = "/calendar";
const COOKIE_SEPARATOR = ".";

export type GoogleConnectOutcome =
  | "connected"
  | "denied"
  | "invalid"
  | "forbidden"
  | "scope_missing"
  | "failed"
  | "unavailable";

export function connectStateCookieValue(nonce: string, tenantId: string): string {
  return `${nonce}${COOKIE_SEPARATOR}${tenantId}`;
}

export function isValidConnectState(cookieValue: string | undefined, returnedState: string | null, tenantId: string): boolean {
  if (!cookieValue || !returnedState) return false;
  const separatorIndex = cookieValue.lastIndexOf(COOKIE_SEPARATOR);
  if (separatorIndex <= 0) return false;
  const expectedNonce = Buffer.from(cookieValue.slice(0, separatorIndex));
  const cookieTenantId = cookieValue.slice(separatorIndex + 1);
  const receivedNonce = Buffer.from(returnedState);
  if (cookieTenantId !== tenantId || expectedNonce.length !== receivedNonce.length) return false;
  return timingSafeEqual(expectedNonce, receivedNonce);
}

export function googleConnectReturnUrl(appUrl: string, outcome: GoogleConnectOutcome): string {
  return `${appUrl}${GOOGLE_CONNECT_RETURN_PATH}?google=${outcome}`;
}

/** What the doctor is told when completing the connect failed. Unknown errors are a generic failure. */
export function outcomeForConnectError(error: unknown): GoogleConnectOutcome {
  if (!(error instanceof AppError)) return "failed";
  if (error.code === "FORBIDDEN") return "forbidden";
  if (error.code === "VALIDATION") return "scope_missing";
  return "failed";
}
