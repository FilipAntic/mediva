import { describe, expect, it } from "vitest";
import { NEWS_ITEMS, newsFor, type NewsItem, type NewsReader } from "@/lib/guide/whats-new";

const item: NewsItem = {
  key: "news.example", publishedOn: "2031-03-10", title: "Primer", body: "Opis", href: "/calendar", linkLabel: "Otvori",
  vertical: "dental", permissions: ["appointments.read", "patients.read"], isForProvidersOnly: false, isHighlighted: false,
};
const reader: NewsReader = {
  vertical: "dental", permissions: new Set(["appointments.read", "patients.read"]), isProvider: false,
  memberSince: new Date("2031-03-09T23:59:59.999Z"),
};

describe("news for a member", () => {
  it("shows an item to a member who can use it and joined before it", () => {
    expect(newsFor(reader, [item])).toEqual([item]);
  });

  it.each<[string, Partial<NewsReader>]>([
    ["joined on the day it was published", { memberSince: new Date("2031-03-10T00:00:00.000Z") }],
    ["lacks one of the permissions", { permissions: new Set(["appointments.read"]) }],
    ["works in another kind of institution", { vertical: "laboratory" }],
  ])("hides it from a member who %s", (_reason, difference) => {
    expect(newsFor({ ...reader, ...difference }, [item])).toEqual([]);
  });

  it("shows news for doctors only to doctors", () => {
    const doctorItem = { ...item, isForProvidersOnly: true };
    expect(newsFor(reader, [doctorItem])).toEqual([]);
    expect(newsFor({ ...reader, isProvider: true }, [doctorItem])).toEqual([doctorItem]);
  });
});

describe("the published news", () => {
  it("has unique, storable keys, real dates and app links, newest first", () => {
    expect(new Set(NEWS_ITEMS.map((news) => news.key)).size).toBe(NEWS_ITEMS.length);
    for (const news of NEWS_ITEMS) {
      expect(news.key).toMatch(/^news\.[a-z0-9_-]+$/);
      expect(new Date(`${news.publishedOn}T00:00:00.000Z`).toISOString().slice(0, 10)).toBe(news.publishedOn);
      expect(news.href).toMatch(/^\//);
    }
    const dates = NEWS_ITEMS.map((news) => news.publishedOn);
    expect(dates).toEqual([...dates].sort().reverse());
  });
});
