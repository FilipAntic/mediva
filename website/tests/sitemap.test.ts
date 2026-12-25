import { describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { publishedArticles } from "@/content/resources";

// The real URL builder needs Next's navigation, which does not load in unit tests.
vi.mock("@/lib/seo", () => ({ absoluteUrl: (href: unknown, locale: string) => `${locale}:${typeof href === "string" ? href : JSON.stringify(href)}` }));

describe("sitemap", () => {
  it("leaves out priority and change frequency, which Google ignores", () => {
    for (const entry of sitemap()) {
      expect(entry).not.toHaveProperty("priority");
      expect(entry).not.toHaveProperty("changeFrequency");
    }
  });

  it("gives a date only for articles, where the real one is known", () => {
    const dated = sitemap().filter((entry) => entry.lastModified);
    expect(dated).toHaveLength([...publishedArticles("sr"), ...publishedArticles("en")].filter((a) => !a.noindex).length);
    expect(dated.every((entry) => entry.url.includes("/resources/"))).toBe(true);
  });

  it("lists every address once", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(new Set(urls).size).toBe(urls.length);
  });
});
