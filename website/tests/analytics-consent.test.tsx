import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConsentBanner } from "@/components/analytics/consent-banner";
import { CookieSettingsButton } from "@/components/analytics/cookie-settings-button";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import { clearAnalyticsConsent, CONSENT_STORAGE_KEY, readAnalyticsConsent, saveAnalyticsConsent } from "@/lib/analytics-consent";
import { googleAnalyticsSnippet, parseMeasurementId } from "@/lib/google-analytics";
import { renderWithIntl } from "./render";

vi.mock("next/script", () => ({ default: ({ id, src }: { id: string; src?: string }) => <i data-testid={id} data-src={src} /> }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

const MEASUREMENT_ID = "G-TEST123";
const DISABLE_FLAG = `ga-disable-${MEASUREMENT_ID}`;
const isAnalyticsDisabled = () => (window as unknown as Record<string, boolean>)[DISABLE_FLAG];

function renderAnalytics(locale: "sr" | "en" = "sr") {
  return renderWithIntl(<><CookieSettingsButton /><GoogleAnalytics measurementId={MEASUREMENT_ID} /><ConsentBanner /></>, locale);
}

beforeEach(() => clearAnalyticsConsent());
afterEach(() => vi.restoreAllMocks());

describe("analytics consent", () => {
  it("loads nothing and asks when the visitor has not chosen yet", () => {
    renderAnalytics();
    expect(screen.queryByTestId("google-analytics")).toBeNull();
    expect(screen.getByRole("region", { name: "Kolačići za analitiku" })).toBeInTheDocument();
  });

  it("loads Google Analytics after the visitor accepts, and hides the banner", async () => {
    renderAnalytics();
    await userEvent.click(screen.getByRole("button", { name: "Prihvatam" }));
    expect(screen.getByTestId("google-analytics").dataset.src).toBe(`https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`);
    expect(screen.queryByRole("region")).toBeNull();
    expect(isAnalyticsDisabled()).toBe(false);
  });

  it("never loads Google Analytics after the visitor declines, and does not ask again", async () => {
    const { unmount } = renderAnalytics("en");
    await userEvent.click(screen.getByRole("button", { name: "Decline" }));
    unmount();
    renderAnalytics("en");
    expect(screen.queryByTestId("google-analytics")).toBeNull();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("stops analytics, deletes only its cookies and asks again when the visitor reopens cookie settings", async () => {
    saveAnalyticsConsent("granted");
    document.cookie = "_ga=1; path=/";
    document.cookie = "_ga_TEST123=1; path=/";
    document.cookie = "NEXT_LOCALE=sr; path=/";
    renderAnalytics();
    await userEvent.click(screen.getByRole("button", { name: "Podešavanje kolačića" }));
    expect(isAnalyticsDisabled()).toBe(true);
    expect(document.cookie).toBe("NEXT_LOCALE=sr");
    expect(screen.getByRole("region")).toBeInTheDocument();
  });

  it("follows a choice made in another tab", () => {
    renderAnalytics();
    act(() => {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, "granted");
      window.dispatchEvent(new StorageEvent("storage"));
    });
    expect(screen.getByTestId("google-analytics")).toBeInTheDocument();
  });

  it("treats an unexpected stored value as no choice", () => {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, "yes");
    expect(readAnalyticsConsent()).toBeNull();
  });

  it("remembers the choice for the visit when the browser blocks storage", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    saveAnalyticsConsent("denied");
    expect(readAnalyticsConsent()).toBe("denied");
  });
});

describe("Google Analytics configuration", () => {
  it("is off when the measurement id is missing or blank", () => {
    expect(parseMeasurementId(undefined)).toBeNull();
    expect(parseMeasurementId("  ")).toBeNull();
  });

  it("accepts a valid measurement id", () => {
    expect(parseMeasurementId(" G-ABC123 ")).toBe("G-ABC123");
  });

  it("rejects a malformed measurement id", () => {
    expect(() => parseMeasurementId('G-1");alert(1)')).toThrow(/NEXT_PUBLIC_GA_MEASUREMENT_ID/);
    expect(() => parseMeasurementId("GTM-ABC123")).toThrow(/NEXT_PUBLIC_GA_MEASUREMENT_ID/);
  });

  it("keeps cookies on the website's own host and advertising off", () => {
    const snippet = googleAnalyticsSnippet(MEASUREMENT_ID);
    expect(snippet).toContain('cookie_domain: "none"');
    expect(snippet).toContain('ad_storage: "denied"');
    expect(snippet).toContain("allow_google_signals: false");
  });
});
