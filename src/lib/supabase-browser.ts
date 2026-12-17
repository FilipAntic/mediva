import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_COOKIE_OPTIONS } from "@/lib/supabase-cookie";

/**
 * Supabase client for the browser that reads and writes the user's session cookie
 * (the same cookie the server reads). For flows that must run in the browser,
 * such as storing a session from a link or a passkey prompt.
 */
export function createSupabaseBrowserClient() {
  // Referenced literally so Next inlines the public values at build time.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error("Supabase browser client: NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set.");
  }
  return createBrowserClient(url, publishableKey, { cookieOptions: SUPABASE_COOKIE_OPTIONS });
}
