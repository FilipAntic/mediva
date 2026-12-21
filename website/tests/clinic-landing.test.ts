import { describe, expect, it, vi } from "vitest";
import { CLINIC_LANDING, CLINIC_LANDING_PATHNAME, campaignSignupHref } from "@/content/clinic-landing";
import { PUBLIC_PLANS } from "@/content/plans";
import { routing } from "@/i18n/routing";
import sitemap from "@/app/sitemap";

vi.mock("@/lib/seo", () => ({ absoluteUrl: (href: unknown, locale: string) => `${locale}:${typeof href === "string" ? href : JSON.stringify(href)}` }));

describe("campaign landing page for dental practices", () => {
  it("lives at /sr/za-ordinacije", () => {
    expect(routing.pathnames[CLINIC_LANDING_PATHNAME]).toEqual({ sr: "/za-ordinacije", en: "/for-clinics" });
  });

  it("sends 'start free' to the app's sign-up with the campaign source", () => {
    expect(campaignSignupHref("https://app.mediva.rs/signup")).toBe("https://app.mediva.rs/signup?izvor=meta");
  });

  it("keeps parameters the sign-up link already has", () => {
    expect(campaignSignupHref("https://app.mediva.rs/signup?x=1")).toBe("https://app.mediva.rs/signup?x=1&izvor=meta");
  });

  it("falls back to the contact page when sign-up is not configured", () => {
    expect(campaignSignupHref(null)).toBe("/contact");
  });

  it("stays out of the sitemap, so search visits do not mix with campaign visits", () => {
    expect(sitemap().some((entry) => entry.url.includes(CLINIC_LANDING_PATHNAME))).toBe(false);
  });

  it("quotes the Pro price from the plan catalog", () => {
    const pro = PUBLIC_PLANS.find((plan) => plan.key === "pro");

    expect(CLINIC_LANDING.plans.items[1].title).toContain(`${pro?.priceMonthlyEur} €`);
  });
});
