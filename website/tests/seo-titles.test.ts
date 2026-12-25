import { describe, expect, it } from "vitest";
import sr from "../messages/sr.json";
import en from "../messages/en.json";

const MESSAGES_BY_LOCALE = { sr, en } as const;
const BRAND_SUFFIX = " | Mediva";
/** Longer titles are usually cut in Google's results. */
const TITLE_MAX_LENGTH = 60;

/** Titles as Google shows them: the home page sets the whole title, the others get the brand from the layout. */
function searchTitles(messages: typeof sr) {
  return {
    home: messages.home.meta.title,
    dentalPage: messages.dentalPage.meta.title + BRAND_SUFFIX,
    pricing: messages.pricing.meta.title + BRAND_SUFFIX,
    demo: messages.demo.meta.title + BRAND_SUFFIX,
  };
}

describe("search titles of the main pages", () => {
  it("each Serbian page targets its own search phrase", () => {
    const titles = searchTitles(sr);
    expect(titles.home).toMatch(/^Program i softver za stomatološke ordinacije/);
    expect(titles.dentalPage).toMatch(/^Softver za vođenje stomatološke ordinacije/);
    expect(titles.pricing).toMatch(/^Cena programa za stomatologe/);
    expect(titles.demo).toMatch(/^Demo programa za stomatologe/);
  });

  for (const locale of ["sr", "en"] as const) {
    const messages = MESSAGES_BY_LOCALE[locale] as typeof sr;

    it(`${locale}: titles differ, name the brand once and fit in the results`, () => {
      const titles = Object.values(searchTitles(messages));
      expect(new Set(titles).size).toBe(titles.length);
      for (const title of titles) {
        expect(title.match(/Mediva/g)).toHaveLength(1);
        expect(title.length, title).toBeLessThanOrEqual(TITLE_MAX_LENGTH);
      }
    });

    it(`${locale}: the pricing title names no plan that is not on the page`, () => {
      expect(messages.pricing.meta.title).not.toMatch(/business/i);
    });
  }

  it("the home page keeps both phrases: program and softver", () => {
    expect(sr.home.hero.title).toContain("Program za stomatološke ordinacije");
    for (const text of [sr.home.meta.title, sr.home.meta.description, sr.home.hero.lead]) {
      expect(text).toMatch(/softver za stomatološke ordinacije/i);
    }
  });

  it("the main headings say what the page is about", () => {
    expect(sr.home.hero.title).toMatch(/^Program za stomatološke ordinacije/);
    expect(sr.pricing.hero.title).toBe("Cene programa za stomatološke ordinacije");
  });
});
