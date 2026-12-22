import { describe, expect, it } from "vitest";
import { ARTICLES, articleBySlug, publishedArticles } from "@/content/resources";
import sr from "../messages/sr.json";

/** Upper limit for a meta description. Google usually shows about 160 characters, so the key message goes first. */
const MAX_META_DESCRIPTION_CHARS = 200;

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

  it("keeps meta descriptions within the length limit", () => {
    for (const article of ARTICLES) {
      expect(article.metaDescription.length, article.slug).toBeLessThanOrEqual(MAX_META_DESCRIPTION_CHARS);
    }
  });

  it("publishes the treatment plan article in Serbian", () => {
    const article = articleBySlug("sr", "plan-terapije-za-pacijenta-sablon");
    expect(article?.title).toBe("Plan terapije za pacijenta: šta treba da sadrži (sa šablonom)");
  });

  describe("guide to opening a dental practice", () => {
    const article = articleBySlug("sr", "kako-otvoriti-stomatolosku-ordinaciju-u-srbiji");

    it("is published in Serbian", () => {
      expect(article?.title).toBe("Kako otvoriti stomatološku ordinaciju u Srbiji: uslovi, dokumentacija i troškovi");
    });

    it("numbers its twelve sections in order", () => {
      const numbers = article?.body.flatMap((b) => (b.type === "h2" ? (b.text.match(/^(\d+)\./)?.[1] ?? []) : []));
      expect(numbers).toEqual(Array.from({ length: 12 }, (_, i) => String(i + 1)));
    });

    it("says that dental records are kept permanently", () => {
      const tableRows = article?.body.flatMap((b) => (b.type === "table" ? b.rows : []));
      expect(tableRows).toContainEqual(["Stomatološki karton", "Trajno"]);
    });
  });

  describe("comparison of dental software", () => {
    const article = articleBySlug("sr", "programi-za-stomatoloske-ordinacije-srbija-2026");
    const rows = article?.body.flatMap((b) => (b.type === "table" ? b.rows : [])) ?? [];

    it("compares as many programs as its description says", () => {
      const stated = Number(article?.metaDescription.match(/(\d+) programa/)?.[1]);
      expect(rows).toHaveLength(stated);
      expect(article?.summary).toContain(`${stated} programa`);
    });

    it("has an English version with the same programs in the same order", () => {
      const english = articleBySlug("en", "dental-practice-software-serbia-2026-comparison");
      const englishRows = english?.body.flatMap((b) => (b.type === "table" ? b.rows : [])) ?? [];
      expect(englishRows.map((r) => r[0])).toEqual(rows.map((r) => r[0]));
      expect(english?.translationKey).toBe(article?.translationKey);
    });

    it("gives Mediva's current Pro price", () => {
      expect(rows.find((r) => r[0] === "Mediva")?.[1]).toBe("0 € ili 20 € mesečno / 220 € godišnje");
    });
  });

  describe("free software article", () => {
    const article = articleBySlug("sr", "besplatan-program-za-stomatolosku-ordinaciju");

    it("is published in Serbian and links to the comparison", () => {
      expect(article?.related).toContain("software-comparison");
    });

    it("lists the same Mediva Free patient limit as the pricing page", () => {
      const mediva = article?.body.flatMap((b) => (b.type === "table" ? b.rows : [])).find((r) => r[0] === "Mediva Free");
      expect(mediva?.[1]).toContain("Do 100 aktivnih pacijenata");
      expect(sr.pricing.plans.free.limits).toContain("Do 100 aktivnih pacijenata");
    });
  });

  describe("short guide to practice software", () => {
    const article = articleBySlug("sr", "program-za-vodjenje-stomatoloske-ordinacije");

    it("has its search phrase in the title, page title and first paragraph", () => {
      const firstBlock = article?.body[0];
      expect(article?.title).toMatch(/^Program za vođenje stomatološke ordinacije/);
      expect(article?.seoTitle).toMatch(/^Program za vođenje stomatološke ordinacije/);
      expect(firstBlock?.type === "p" && firstBlock.text).toContain("program za vođenje stomatološke ordinacije");
    });

    it("is the only article that targets its search phrase", () => {
      const phrase = "program za vođenje stomatološke ordinacije";
      const targeting = publishedArticles("sr").filter((a) => [a.primaryKeyword, ...a.secondaryKeywords].includes(phrase));
      expect(targeting.map((a) => a.translationKey)).toEqual(["practice-software-guide"]);
    });

    it("says that a dentist working alone must also keep electronic records", () => {
      const body = article?.body ?? [];
      const question = body.findIndex((b) => b.type === "h3" && b.text === "Da li mi treba program ako radim sam?");
      const answer = body[question + 1];
      expect(answer?.type === "p" && answer.text).toMatch(/^Da\..*92\/2023.*u elektronskom obliku/);
    });

    it("gives the same free patient limit as the pricing page", () => {
      const text = article?.body.map((b) => ("text" in b ? b.text : "")).join(" ");
      expect(text).toContain("do 100 aktivnih pacijenata");
      expect(sr.pricing.plans.free.limits).toContain("Do 100 aktivnih pacijenata");
    });
  });

  describe("AI dictation article", () => {
    const article = articleBySlug("sr", "ai-diktiranje-za-stomatologe");
    const text = article?.body.map((b) => ("text" in b ? b.text : "items" in b ? b.items.join(" ") : "")).join(" ") ?? "";

    it("gives the same monthly AI minutes as the pricing page", () => {
      expect(sr.pricing.plans.pro.features).toContain("AI diktiranje — do 300 minuta mesečno");
      expect(text).toContain("do 300 minuta mesečno");
    });

    it("says the dentist reviews and signs, and that the recording is not kept", () => {
      expect(text).toContain("potpisuje");
      expect(text).toContain("ne čuva audio snimak");
    });
  });

  describe("laboratory software article", () => {
    const article = articleBySlug("sr", "program-za-mikrobiolosku-laboratoriju");
    const rows = article?.body.flatMap((b) => (b.type === "table" ? b.rows : [])) ?? [];

    it("lists the same scope as the laboratory page", () => {
      expect(rows.map((r) => r[0])).toEqual(sr.labPage.scope.covered.items);
      expect(rows.map((r) => r[1])).toEqual(sr.labPage.scope.notCovered.items);
    });

    it("links to the laboratory page", () => {
      const links = article?.body.flatMap((b) => (b.type === "links" ? b.items.map((i) => i.href) : []));
      expect(links).toContain("/solutions/microbiology-laboratories");
    });
  });
});
