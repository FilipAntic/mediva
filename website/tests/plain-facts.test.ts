import { describe, expect, it } from "vitest";
import { PUBLIC_PLANS } from "@/content/plans";
import sr from "../messages/sr.json";
import en from "../messages/en.json";

/**
 * The first sentences of the home, pricing and about pages state the price in plain words, because AI search
 * tools quote them. These texts must follow content/plans.ts (and the app's plan catalog) when prices change.
 */
const pro = PUBLIC_PLANS.find((p) => p.key === "pro")!;
const FREE_PATIENT_LIMIT = 100;

describe("plain facts at the top of the main pages", () => {
  it("states the current Pro price on the home page", () => {
    expect(sr.home.hero.lead).toContain(`${pro.priceMonthlyEur} €`);
    expect(en.home.hero.lead).toContain(`€${pro.priceMonthlyEur}`);
  });

  it("states the monthly and yearly Pro price and the Free patient limit on the pricing page", () => {
    for (const text of [sr.pricing.hero.lead, sr.about.sections.at(-1)!.body]) {
      expect(text).toContain(`${pro.priceMonthlyEur} €`);
      expect(text).toContain(`${pro.priceYearlyEur} €`);
      expect(text).toContain(String(FREE_PATIENT_LIMIT));
    }
    for (const text of [en.pricing.hero.lead, en.about.sections.at(-1)!.body]) {
      expect(text).toContain(`€${pro.priceMonthlyEur}`);
      expect(text).toContain(`€${pro.priceYearlyEur}`);
      expect(text).toContain(String(FREE_PATIENT_LIMIT));
    }
  });

  it("says who Mediva is for and where, in the site-wide description", () => {
    expect(sr.brand.description).toMatch(/stomatološke ordinacije.*Srbiji/);
    expect(en.brand.description).toMatch(/dental practices.*Serbia/);
  });
});
