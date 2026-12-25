import { z } from "zod";

/**
 * Where a self-registration came from, so the sign-up funnel can tell paid campaigns apart.
 * Only values on this list are stored: a link cannot write free text into the analytics.
 * The website's ad landing page links to /signup?izvor=meta or ?izvor=google, from the ad's utm_source
 * (website/src/content/clinic-landing.ts, CAMPAIGN_SOURCES: keep both lists equal).
 */
export const SIGNUP_SOURCES = ["meta", "google"] as const;
export type SignupSource = (typeof SIGNUP_SOURCES)[number];

export const SIGNUP_SOURCE_PARAM = "izvor";

/** An unknown or tampered value is dropped instead of failing the sign-up. */
export const signupSourceSchema = z.enum(SIGNUP_SOURCES).optional().catch(undefined);

export function signupSourceFromParam(value: string | string[] | undefined): SignupSource | null {
  const parsed = signupSourceSchema.parse(Array.isArray(value) ? value[0] : value);
  return parsed ?? null;
}
