/**
 * Explicit auth cookie name. Supabase derives the default from the project hostname, so two local
 * projects on 127.0.0.1 (or two apps on one domain) would overwrite each other's sessions.
 */
export const SUPABASE_COOKIE_OPTIONS = {
  name: "sb-medora-auth",
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
};
