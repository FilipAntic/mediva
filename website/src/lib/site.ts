import { parseMeasurementId } from "./google-analytics";

/**
 * Site-wide configuration from environment variables. No domain is hard-coded: until the official domain is
 * connected, NEXT_PUBLIC_SITE_URL points at the temporary hosting URL.
 */
function clean(url: string | undefined) {
  return url ? url.replace(/\/+$/, "") : undefined;
}

export const SITE_URL =
  clean(process.env.NEXT_PUBLIC_SITE_URL) ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3200");

/** Clinic application (login for existing customers). Optional until the app has its own domain. */
export const APP_URL = clean(process.env.NEXT_PUBLIC_APP_URL) ?? null;

/** Public contact e-mail, shown only when configured (never invented). */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;

/** Legal operator details for the privacy policy / imprint; shown only when configured. */
export const OPERATOR = {
  name: process.env.NEXT_PUBLIC_OPERATOR_NAME?.trim() || null,
  address: process.env.NEXT_PUBLIC_OPERATOR_ADDRESS?.trim() || null,
  registrationNo: process.env.NEXT_PUBLIC_OPERATOR_REG_NO?.trim() || null,
  taxId: process.env.NEXT_PUBLIC_OPERATOR_TAX_ID?.trim() || null,
};

/** Google Analytics 4 measurement id; without it neither analytics nor the cookie banner is shown. */
export const GA_MEASUREMENT_ID = parseMeasurementId(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID);

/** Production indexing switch: preview deployments must not be indexed. */
export const ALLOW_INDEXING = process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true";
