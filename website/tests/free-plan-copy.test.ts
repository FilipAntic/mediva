import { describe, expect, it } from "vitest";
import sr from "../messages/sr.json";
import en from "../messages/en.json";
import { CLINIC_LANDING } from "@/content/clinic-landing";
import { ARTICLES } from "@/content/resources";

const ALL_COPY = { sr, en, landing: CLINIC_LANDING };
/** The app counts only patients that are not archived (../src/server/services/usage.ts). */
const LIMIT_WITHOUT_ACTIVE = /(?:do|up to|than|dostignem|posle|reach|after) 100 (?:pacijenata|patients)/i;

describe("Free plan limit", () => {
  it("is described as active patients on every page", () => {
    for (const copy of Object.values(ALL_COPY)) {
      expect(JSON.stringify(copy).match(new RegExp(LIMIT_WITHOUT_ACTIVE, "gi")) ?? []).toEqual([]);
    }
  });

  it("is described as active patients wherever an article names Mediva Free", () => {
    const withoutActive = /Mediva Free[^,;]{0,40}(?:do|up to) 100 (?:pacijenata|patients)/;
    expect(ARTICLES.filter((article) => withoutActive.test(JSON.stringify(article.body))).map((article) => article.slug)).toEqual([]);
  });

  it("the pricing page explains that archived patients do not count", () => {
    expect(sr.pricing.faq[1].a).toMatch(/arhivirani.*ne računaju/i);
    expect(en.pricing.faq[1].a).toMatch(/archived.*not count/i);
  });
});

describe("free data migration", () => {
  it("is promised only with the Pro plan", () => {
    expect(sr.pricing.plans.pro.features.join(" ")).toContain("Besplatan prenos podataka");
    expect(sr.faq.items[9].a).toContain("uz Pro paket");
    expect(en.faq.items[9].a).toContain("with the Pro plan");
    expect(CLINIC_LANDING.hero.trust.join(" ")).toContain("uz Pro");
    expect(CLINIC_LANDING.steps.items[2].body).toContain("Uz Pro paket");
  });
});
