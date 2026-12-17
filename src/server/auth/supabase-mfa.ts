import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { MfaGateway } from "../services/platform-passkeys";

/** MFA calls of the signed-in user through the server Supabase client. Errors carry no personal data. */
export function supabaseMfaGateway(supabase: SupabaseClient): MfaGateway {
  return {
    async listFactors() {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw new Error(`Supabase MFA listFactors failed (status ${error.status ?? "unknown"})`);
      return data.all;
    },
    async unenroll(factorId) {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) throw new Error(`Supabase MFA unenroll failed for factor ${factorId} (status ${error.status ?? "unknown"})`);
    },
  };
}
