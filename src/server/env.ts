/** Server-side environment access with clear errors for missing configuration. */
function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable ${name}`);
  return v;
}

export const env = {
  get supabaseUrl() { return required("NEXT_PUBLIC_SUPABASE_URL"); },
  get supabasePublishableKey() { return required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"); },
  get supabaseSecretKey() { return required("SUPABASE_SECRET_KEY"); },
  /** Public self-registration (Free plan). Off unless explicitly "true" — needs terms/DPA texts before launch. */
  get signupEnabled() { return process.env.PUBLIC_SIGNUP_ENABLED === "true"; },
  /** Version of the terms + data processing agreement shown at clinic registration. */
  get termsVersion() { return process.env.TERMS_VERSION ?? "nacrt-2026-11"; },
  get appUrl() { return (process.env.APP_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3100")).replace(/\/$/, ""); },
};
