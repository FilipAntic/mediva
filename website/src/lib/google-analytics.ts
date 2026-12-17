const MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]+$/;
const GA_COOKIE_PATTERN = /^_ga(_|$)/;

/** Null when not configured (analytics and the cookie banner are off). A malformed id stops the build. */
export function parseMeasurementId(value: string | undefined): string | null {
  const measurementId = value?.trim();
  if (!measurementId) return null;
  if (!MEASUREMENT_ID_PATTERN.test(measurementId)) {
    throw new Error(`NEXT_PUBLIC_GA_MEASUREMENT_ID must look like "G-XXXXXXXXXX", got "${measurementId}"`);
  }
  return measurementId;
}

/**
 * Start-up snippet for gtag.js. Advertising use is off. `cookie_domain: "none"` keeps the cookies on this host:
 * the default would set them on the whole domain, so the clinic app and the clinics' sites would receive them too.
 */
export function googleAnalyticsSnippet(measurementId: string): string {
  return `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
gtag("js", new Date());
gtag("config", "${measurementId}", { cookie_domain: "none", allow_google_signals: false, allow_ad_personalization_signals: false });`;
}

/** Google's documented opt-out switch; it also stops a gtag.js that is already loaded. */
export function setGoogleAnalyticsDisabled(measurementId: string, isDisabled: boolean): void {
  (window as unknown as Record<string, boolean>)[`ga-disable-${measurementId}`] = isDisabled;
}

export function deleteGoogleAnalyticsCookies(): void {
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0].trim();
    if (GA_COOKIE_PATTERN.test(name)) document.cookie = `${name}=; path=/; max-age=0`;
  }
}
