import { readGoogleCalendarConfig } from "./google/config";
import { readWhatsAppConfig } from "./whatsapp/config";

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
  /**
   * Passkeys as the platform admins' second factor. Off unless explicitly "true": hosted Supabase does not support
   * WebAuthn MFA yet (local Supabase does), so it stays off in production until it does.
   */
  get platformPasskeysEnabled() { return process.env.PLATFORM_PASSKEYS_ENABLED === "true"; },
  /** Version of the terms + data processing agreement shown at clinic registration. */
  get termsVersion() { return process.env.TERMS_VERSION ?? "nacrt-2026-11"; },
  /** Clinic sites live at <slug>.<root>, e.g. "mediva.rs" (or "localhost:3200" locally). Unset: path previews only. */
  get sitesRootDomain() { return process.env.SITES_ROOT_DOMAIN?.trim() || null; },
  /** The public website app (serves clinic sites; /s/<slug> works before a sites domain exists). */
  get websiteUrl() { return process.env.WEBSITE_URL?.trim().replace(/\/$/, "") || null; },
  /** Shared secret between the clinic app and the website app for the clinic-site endpoints. */
  get sitesApiSecret() { return process.env.SITES_API_SECRET || null; },
  /** Google Calendar sync: null when not configured (feature off); throws when only partly configured. */
  get googleCalendar() { return readGoogleCalendarConfig(process.env); },
  /** WhatsApp appointment reminders: null when not configured (sending off); throws when only partly configured. */
  get whatsApp() { return readWhatsAppConfig(process.env); },
  get appUrl() { return (process.env.APP_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3100")).replace(/\/$/, ""); },
};
