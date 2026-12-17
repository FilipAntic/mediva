/**
 * The visitor's choice about analytics cookies. Google Analytics may only load after "granted"; until the
 * visitor chooses, the choice is null and nothing is loaded. Stored in this browser only, per host.
 */
export type AnalyticsConsent = "granted" | "denied";

export const CONSENT_STORAGE_KEY = "mediva_analytics_consent";

const listeners = new Set<() => void>();
/** Used when the browser blocks localStorage: the choice then lasts until the page is closed. */
let consentWithoutStorage: AnalyticsConsent | null = null;

function parseConsent(value: string | null): AnalyticsConsent | null {
  return value === "granted" || value === "denied" ? value : null;
}

export function readAnalyticsConsent(): AnalyticsConsent | null {
  try {
    return parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY)) ?? consentWithoutStorage;
  } catch {
    return consentWithoutStorage;
  }
}

export function saveAnalyticsConsent(consent: AnalyticsConsent): void {
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, consent);
    consentWithoutStorage = null;
  } catch {
    consentWithoutStorage = consent;
  }
  listeners.forEach((notify) => notify());
}

/** Forgets the choice, so analytics stops and the visitor is asked again. */
export function clearAnalyticsConsent(): void {
  consentWithoutStorage = null;
  try {
    window.localStorage.removeItem(CONSENT_STORAGE_KEY);
  } catch {
    // Storage is blocked, so nothing was stored there; the in-memory choice is already cleared above.
  }
  listeners.forEach((notify) => notify());
}

/** Calls `notify` when the choice changes in this tab or in another one. Returns the unsubscribe function. */
export function subscribeToAnalyticsConsent(notify: () => void): () => void {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}
