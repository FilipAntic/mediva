import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "../env";
import type { IdentityAdmin } from "../services/staff";
import { AppError } from "../errors";

/** Service-role Supabase client. SERVER ONLY — never expose the secret key to the browser. */
function adminClient() {
  return createClient(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export const supabaseIdentityAdmin: IdentityAdmin = {
  async inviteUser(email, redirectTo, metadata) {
    const { data, error } = await adminClient().auth.admin.inviteUserByEmail(email, { redirectTo, data: metadata });
    if (error || !data.user) {
      console.error("[auth] invite failed", { status: error?.status, code: error?.code });
      throw new AppError("CONFLICT", "Slanje pozivnice nije uspelo. Pokušajte ponovo ili proverite e-mail adresu.");
    }
    return { userId: data.user.id };
  },
};
