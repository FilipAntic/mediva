import { describe, expect, it } from "vitest";
import sr from "../messages/sr.json";
import en from "../messages/en.json";

const GOOGLE_CALENDAR_BY_LOCALE = { sr: "Google Kalendar", en: "Google Calendar" } as const;
const MESSAGES_BY_LOCALE = { sr, en } as const;

describe("Google Calendar on the website", () => {
  for (const locale of ["sr", "en"] as const) {
    const messages = MESSAGES_BY_LOCALE[locale];
    const name = GOOGLE_CALENDAR_BY_LOCALE[locale];

    it(`${locale}: the scheduling page explains the connection in its steps and FAQ`, () => {
      const scheduling = messages.features.items.scheduling;
      expect(scheduling.how.some((step) => step.title.includes(name))).toBe(true);
      expect(scheduling.faq.some((item) => item.q.includes(name))).toBe(true);
    });

    it(`${locale}: the FAQ says the connection is one-way, so nobody expects changes from Google to come back`, () => {
      const answer = messages.features.items.scheduling.faq.find((item) => item.q.includes(name))?.a ?? "";
      expect(answer).toMatch(locale === "sr" ? /jednosmern/ : /one-way/);
    });

    it(`${locale}: the free plan lists it, because it is available on every plan`, () => {
      expect(messages.pricing.plans.free.features.some((feature) => feature.includes(name))).toBe(true);
    });
  }
});
