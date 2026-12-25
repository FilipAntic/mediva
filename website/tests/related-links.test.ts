import { describe, expect, it } from "vitest";
import { FEATURES } from "@/content/modules";
import { FEATURE_GUIDES, RELATED_LINKS, relatedFeatures, relatedLinkHref } from "@/content/related-links";

const LOCALES = ["sr", "en"] as const;
const allGroups = LOCALES.flatMap((locale) => [
  ...Object.entries(RELATED_LINKS).map(([page, groups]) => ({ page, locale, links: groups[locale]?.links ?? [] })),
  ...Object.entries(FEATURE_GUIDES).map(([page, guides]) => ({ page, locale, links: guides[locale] ?? [] })),
]);

describe("links between pages", () => {
  it("every target exists in the language of the page", () => {
    const missing = allGroups.flatMap(({ page, locale, links }) =>
      links.filter((link) => relatedLinkHref(link.target, locale) === null).map((link) => `${locale} ${page}: ${link.label}`));
    expect(missing).toEqual([]);
  });

  it("no page links to the same target twice", () => {
    for (const { page, locale, links } of allGroups) {
      const targets = links.map((link) => JSON.stringify(link.target));
      expect(new Set(targets).size, `${locale} ${page}`).toBe(targets.length);
    }
  });

  it("has no address for an article or a page that does not exist in the language", () => {
    expect(relatedLinkHref({ article: "no-such-article" }, "sr")).toBeNull();
    expect(relatedLinkHref({ article: "lab-software" }, "en")).toBeNull();
    expect(relatedLinkHref({ page: "/free-dental-forms" }, "en")).toBeNull();
  });

  it("the page for dentists links to every feature", () => {
    for (const locale of LOCALES) {
      const targets = RELATED_LINKS.dentalClinics[locale]!.links.map((link) => link.target);
      for (const feature of FEATURES) expect(targets).toContainEqual({ feature: feature.key });
    }
  });

  it("every feature is related to three others and gets three links back", () => {
    const linked = FEATURES.flatMap((feature) => relatedFeatures(feature.key).map((related) => related.key));
    for (const feature of FEATURES) {
      expect(relatedFeatures(feature.key)).not.toContain(feature);
      expect(linked.filter((key) => key === feature.key)).toHaveLength(3);
    }
  });
});
