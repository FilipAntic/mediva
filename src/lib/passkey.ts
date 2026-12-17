import type { SupabaseClient } from "@supabase/supabase-js";

/** Passkey (WebAuthn) helpers for the browser: support check and user-facing failure messages. Safe to import from client components. */

/** The fields of a Supabase WebAuthn or Auth error this module reads. */
export type PasskeyFailure = { code?: string; status?: number; cause?: unknown };

const HTTP_TOO_MANY_REQUESTS = 429;
const CANCELLED_CODES = new Set(["ERROR_CEREMONY_ABORTED"]);
const WRONG_ADDRESS_CODES = new Set(["ERROR_INVALID_DOMAIN", "ERROR_INVALID_RP_ID"]);

export const PASSKEY_UNSUPPORTED_MESSAGE = "Ovaj pregledač ne podržava passkey. Koristite kod iz aplikacije.";

function isCancelledByUser(failure: PasskeyFailure): boolean {
  if (failure.code && CANCELLED_CODES.has(failure.code)) return true;
  const causeName = (failure.cause as { name?: unknown } | undefined)?.name;
  return causeName === "NotAllowedError";
}

export function describePasskeyFailure(failure: PasskeyFailure): string {
  if (failure.status === HTTP_TOO_MANY_REQUESTS) return "Previše pokušaja. Sačekajte malo.";
  if (failure.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") return "Ovaj uređaj već ima passkey za vaš nalog.";
  if (isCancelledByUser(failure)) return "Potvrda je otkazana ili je isteklo vreme. Pokušajte ponovo.";
  if (failure.code && WRONG_ADDRESS_CODES.has(failure.code)) return "Passkey ne radi na ovoj adresi aplikacije.";
  return "Passkey trenutno ne radi. Pokušajte ponovo ili koristite kod iz aplikacije.";
}

/** Whether this browser can create and use passkeys at all. */
export function isPasskeySupported(scope: object = globalThis): boolean {
  return "PublicKeyCredential" in scope;
}

type WebAuthnApi = SupabaseClient["auth"]["mfa"]["webauthn"];
type PasskeyCreationOverrides = NonNullable<Parameters<WebAuthnApi["register"]>[1]>;
type PasskeyRequestOptions = NonNullable<Parameters<WebAuthnApi["authenticate"]>[1]>;

/**
 * Supabase's WebAuthn defaults ask for a USB security key (cross-platform, hint "security-key"). Mediva wants the
 * passkey on the device itself (Touch ID, Face ID, Windows Hello; synced by iCloud Keychain or Google Password
 * Manager), always confirmed with biometrics or the device PIN. No attestation: we do not need the device model,
 * and asking for it makes browsers show an extra consent prompt.
 */
export const PASSKEY_CREATION_OVERRIDES: PasskeyCreationOverrides = {
  hints: ["client-device"],
  attestation: "none",
  authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "preferred", userVerification: "required" },
};

const passkeyRequestOverrides: Partial<PasskeyRequestOptions> = { hints: ["client-device"], userVerification: "required" };
/**
 * Supabase types these overrides as complete request options, but merges them over the options the server sends
 * (challenge included), so the partial object above is what it needs at runtime.
 */
export const PASSKEY_REQUEST_OVERRIDES = passkeyRequestOverrides as PasskeyRequestOptions;
