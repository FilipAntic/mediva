import { describe, expect, it } from "vitest";
import { MODULES } from "@/content/modules";
import sr from "../messages/sr.json";
import en from "../messages/en.json";

type FeatureCard = { title: string; feature?: string; module?: string };
const MESSAGES_BY_LOCALE = { sr, en } as const;
/** Modules that share a feature page with others, or have none, must be named on their own card. */
const MODULES_WITH_OWN_CARD = ["googleCalendar", "websiteBuilder", "guide", "forms"];

describe("features page", () => {
  for (const locale of ["sr", "en"] as const) {
    const cards: FeatureCard[] = MESSAGES_BY_LOCALE[locale].features.categories.flatMap((category) => category.cards as FeatureCard[]);
    const cardModules = cards.map((card) => card.module);
    const cardFeatures = cards.map((card) => card.feature);

    it(`${locale}: every available module has a card`, () => {
      const missing = MODULES.filter((module) => module.status === "available")
        .filter((module) => !cardModules.includes(module.key) && (!module.feature || !cardFeatures.includes(module.feature)))
        .map((module) => module.key);
      expect(missing).toEqual([]);
    });

    it(`${locale}: Google Calendar, the clinic website, the in-app guide and the form templates have cards of their own`, () => {
      expect(cardModules).toEqual(expect.arrayContaining(MODULES_WITH_OWN_CARD));
    });

    it(`${locale}: no card advertises a module that is not available yet`, () => {
      const unavailable = MODULES.filter((module) => module.status !== "available").map((module) => module.key as string);
      expect(cardModules.filter((key) => key && unavailable.includes(key))).toEqual([]);
    });
  }
});
