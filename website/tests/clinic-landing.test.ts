import { describe, expect, it, vi } from "vitest";
import { CLINIC_LANDING, CLINIC_LANDING_PATHNAME, campaignSignupHref, campaignSourceFromUtm } from "@/content/clinic-landing";
import { PUBLIC_PLANS } from "@/content/plans";
import { routing } from "@/i18n/routing";
import sitemap from "@/app/sitemap";

vi.mock("@/lib/seo", () => ({ absoluteUrl: (href: unknown, locale: string) => `${locale}:${typeof href === "string" ? href : JSON.stringify(href)}` }));

describe("campaign landing page for dental practices", () => {
  it("lives at /sr/za-ordinacije", () => {
    expect(routing.pathnames[CLINIC_LANDING_PATHNAME]).toEqual({ sr: "/za-ordinacije", en: "/for-clinics" });
  });

  it("sends 'start free' to the app's sign-up with the campaign source", () => {
    expect(campaignSignupHref("meta", "https://app.mediva.rs/signup")).toBe("https://app.mediva.rs/signup?izvor=meta");
    expect(campaignSignupHref("google", "https://app.mediva.rs/signup")).toBe("https://app.mediva.rs/signup?izvor=google");
  });

  it("keeps parameters the sign-up link already has", () => {
    expect(campaignSignupHref("meta", "https://app.mediva.rs/signup?x=1")).toBe("https://app.mediva.rs/signup?x=1&izvor=meta");
  });

  it("adds no source when the visit did not come from an ad", () => {
    expect(campaignSignupHref(null, "https://app.mediva.rs/signup")).toBe("https://app.mediva.rs/signup");
  });

  it("falls back to the contact page when sign-up is not configured", () => {
    expect(campaignSignupHref("google", null)).toBe("/contact");
  });

  it("takes the campaign source from the ad's utm_source", () => {
    expect(campaignSourceFromUtm("meta")).toBe("meta");
    expect(campaignSourceFromUtm("google")).toBe("google");
  });

  it("ignores a missing or unknown utm_source", () => {
    expect(campaignSourceFromUtm(undefined)).toBeNull();
    expect(campaignSourceFromUtm("newsletter")).toBeNull();
    expect(campaignSourceFromUtm("Google")).toBeNull();
  });

  it("uses the first utm_source when the parameter is repeated", () => {
    expect(campaignSourceFromUtm(["google", "meta"])).toBe("google");
  });

  it("stays out of the sitemap, so search visits do not mix with campaign visits", () => {
    expect(sitemap().some((entry) => entry.url.includes(CLINIC_LANDING_PATHNAME))).toBe(false);
  });

  it("quotes the Pro price from the plan catalog", () => {
    const pro = PUBLIC_PLANS.find((plan) => plan.key === "pro");

    expect(CLINIC_LANDING.plans.items[1].title).toContain(`${pro?.priceMonthlyEur} €`);
  });
});
