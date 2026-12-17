import { conflict, notFound, validationError } from "../errors";
import { parseInput } from "../validate";
import { summarizeMfaFactors, type MfaFactor } from "../auth/mfa-factors";
import { passkeyNameSchema } from "@/lib/validation";

/**
 * Passkeys (WebAuthn second factors) of the signed-in platform admin. The browser does the WebAuthn
 * ceremony itself; these functions prepare it, check its result on the server and remove passkeys.
 */

/** Supabase MFA calls for the signed-in user (adapter in `src/server/auth/supabase-mfa.ts`). */
export type MfaGateway = {
  listFactors(): Promise<MfaFactor[]>;
  unenroll(factorId: string): Promise<void>;
};

export type PasskeyAuditEntry = {
  action: "platform.passkey_enrolled" | "platform.passkey_removed";
  entityId: string;
  metadata: { name: string };
};
export type PasskeyAuditor = (entry: PasskeyAuditEntry) => Promise<void>;

/** Validates the name and removes unfinished enrollments, so the browser can register a new passkey. */
export async function preparePasskeyEnrollment(mfa: MfaGateway, raw: unknown): Promise<{ name: string }> {
  const { name } = parseInput(passkeyNameSchema, raw);
  const summary = summarizeMfaFactors(await mfa.listFactors());
  if (summary.passkeys.some((p) => p.name === name)) {
    throw validationError({ name: "Već postoji passkey sa ovim nazivom." });
  }
  for (const factorId of summary.unverifiedFactorIds) await mfa.unenroll(factorId);
  return { name };
}

/** Confirms on the server that the browser really registered the passkey, then records it. */
export async function confirmPasskeyEnrollment(mfa: MfaGateway, name: string, recordAudit: PasskeyAuditor): Promise<void> {
  const passkey = summarizeMfaFactors(await mfa.listFactors()).passkeys.find((p) => p.name === name);
  if (!passkey) throw notFound("Passkey nije sačuvan. Pokušajte ponovo.");
  await recordAudit({ action: "platform.passkey_enrolled", entityId: passkey.id, metadata: { name: passkey.name } });
}

/** Removes one of the admin's passkeys; never the last remaining second factor. */
export async function removePasskey(mfa: MfaGateway, factorId: string, recordAudit: PasskeyAuditor): Promise<void> {
  const summary = summarizeMfaFactors(await mfa.listFactors());
  const passkey = summary.passkeys.find((p) => p.id === factorId);
  if (!passkey) throw notFound("Passkey nije pronađen.");
  const isLastSecondFactor = !summary.verifiedTotpFactorId && summary.passkeys.length === 1;
  if (isLastSecondFactor) throw conflict("Ovo je jedini drugi korak prijave. Prvo podesite aplikaciju za autentifikaciju.");
  await mfa.unenroll(passkey.id);
  await recordAudit({ action: "platform.passkey_removed", entityId: passkey.id, metadata: { name: passkey.name } });
}
