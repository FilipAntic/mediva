import { describe, expect, it } from "vitest";
import { ARTICLES, articleBySlug, publishedArticles } from "@/content/resources";

/** Google shows roughly this many characters of a meta description before cutting it off. */
const MAX_META_DESCRIPTION_CHARS = 160;

describe("articles", () => {
  it("never reuses a slug within one language", () => {
    for (const locale of ["sr", "en"] as const) {
      const slugs = ARTICLES.filter((a) => a.locale === locale).map((a) => a.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  it("links only to related articles that exist in the same language", () => {
    for (const article of publishedArticles("sr").concat(publishedArticles("en"))) {
      for (const key of article.related) {
        const target = ARTICLES.find((a) => a.translationKey === key && a.locale === article.locale && a.status === "published");
        expect(target, `${article.slug} → ${key}`).toBeDefined();
      }
    }
  });

  it("keeps meta descriptions short enough to show in full on Google", () => {
    for (const article of ARTICLES) {
      expect(article.metaDescription.length, article.slug).toBeLessThanOrEqual(MAX_META_DESCRIPTION_CHARS);
    }
  });

  it("publishes the treatment plan article in Serbian", () => {
    const article = articleBySlug("sr", "plan-terapije-za-pacijenta-sablon");
    expect(article?.title).toBe("Plan terapije za pacijenta: šta treba da sadrži (sa šablonom)");
  });
});
