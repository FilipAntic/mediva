/**
 * Second-factor state of a user, derived from Supabase `mfa.listFactors().all`.
 * Pure: takes the factor list, decides nothing about I/O.
 */

/** The fields of a Supabase MFA factor this module reads (Supabase's `Factor` fits this shape). */
export type MfaFactor = {
  id: string;
  factor_type: string;
  status: string;
  friendly_name?: string;
  created_at: string;
};

export type Passkey = { id: string; name: string; createdAtUtc: string };

export type MfaFactorSummary = {
  /** Verified authenticator-app (TOTP) factor, the fallback method. */
  verifiedTotpFactorId: string | null;
  /** Verified passkeys (WebAuthn factors), oldest first. */
  passkeys: Passkey[];
  /** Enrollments that were started but never finished; safe to remove before a new enrollment. */
  unverifiedFactorIds: string[];
};

const VERIFIED = "verified";
const TOTP = "totp";
const WEBAUTHN = "webauthn";
const DEFAULT_PASSKEY_NAME = "Passkey";

export function summarizeMfaFactors(factors: readonly MfaFactor[]): MfaFactorSummary {
  const verified = factors.filter((f) => f.status === VERIFIED);
  const passkeys = verified
    .filter((f) => f.factor_type === WEBAUTHN)
    .map((f) => ({ id: f.id, name: f.friendly_name?.trim() || DEFAULT_PASSKEY_NAME, createdAtUtc: f.created_at }))
    .sort((a, b) => a.createdAtUtc.localeCompare(b.createdAtUtc));
  return {
    verifiedTotpFactorId: verified.find((f) => f.factor_type === TOTP)?.id ?? null,
    passkeys,
    unverifiedFactorIds: factors.filter((f) => f.status !== VERIFIED).map((f) => f.id),
  };
}
