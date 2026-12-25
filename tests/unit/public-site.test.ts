import { describe, expect, it } from "vitest";
import { checkSiteSlugFormat, composePublicSite, groupPriceList, suggestSiteSlug, summarizeWorkingHours, type PublicSiteSource } from "@/server/services/site/public-site";
import { toInternationalDigits } from "@/lib/phone";

const source = (over: Partial<PublicSiteSource> = {}): PublicSiteSource => ({
  slug: "osmeh", look: "svetao", color: "teal", about: "Porodična ordinacija.",
  showHours: true, showServices: true, showPrices: false, showTeam: true, showRequestButton: true, hiddenCategories: [],
  viberPhone: null, whatsappPhone: null, logoPhotoId: null, timezone: "Europe/Belgrade",
  coverPhotoId: null, galleryPhotoIds: [],
  clinicName: "Ordinacija Osmeh", address: "Kralja Petra I 12", phone: "034 123 456", email: null,
  workingHours: { "1": [{ start: "09:00", end: "17:00" }], "2": [{ start: "09:00", end: "17:00" }], "3": [{ start: "09:00", end: "17:00" }], "4": [{ start: "09:00", end: "17:00" }], "5": [{ start: "09:00", end: "17:00" }], "6": [{ start: "08:00", end: "14:00" }], "7": [] },
  services: [{ name: "Pregled", category: null, pricePara: BigInt(250000) }],
  dentists: [{ name: "dr Ana Kovačević", photoId: null }],
  ...over,
});

describe("site address rules", () => {
  it("accepts 3–30 lower-case letters, digits and inner hyphens", () => {
    expect(checkSiteSlugFormat("osmeh")).toEqual({ isValid: true });
    expect(checkSiteSlugFormat("osmeh-kragujevac2")).toEqual({ isValid: true });
  });
  it("rejects bad formats", () => {
    for (const bad of ["ab", "-osmeh", "osmeh-", "Osmeh", "os meh", "osmeh_1", "a".repeat(31), ""]) {
      expect(checkSiteSlugFormat(bad)).toEqual({ isValid: false, reason: "format" });
    }
  });
  it("rejects reserved names", () => {
    expect(checkSiteSlugFormat("admin")).toEqual({ isValid: false, reason: "reserved" });
    expect(checkSiteSlugFormat("www")).toEqual({ isValid: false, reason: "reserved" });
  });
  it("suggests an address from the clinic name, dropping generic words and diacritics", () => {
    expect(suggestSiteSlug("Stomatološka ordinacija Osmeh")).toBe("osmeh");
    expect(suggestSiteSlug("Dr Đorđević Dental Studio")).toBe("djordjevic");
    expect(suggestSiteSlug("Ordinacija")).toBe("ordinacija");
  });
});

describe("working hours summary", () => {
  it("groups consecutive days with the same hours", () => {
    expect(summarizeWorkingHours(source().workingHours!)).toEqual([
      { days: "Ponedeljak – Petak", time: "09:00 – 17:00" },
      { days: "Subota", time: "08:00 – 14:00" },
      { days: "Nedelja", time: "Zatvoreno" },
    ]);
  });
  it("shows split shifts and an all-closed week", () => {
    expect(summarizeWorkingHours({ "1": [{ start: "08:00", end: "12:00" }, { start: "16:00", end: "20:00" }] })[0])
      .toEqual({ days: "Ponedeljak", time: "08:00 – 12:00, 16:00 – 20:00" });
    expect(summarizeWorkingHours({})).toEqual([{ days: "Ponedeljak – Nedelja", time: "Zatvoreno" }]);
  });
});

describe("public site", () => {
  it("never sends sections the clinic switched off", () => {
    const site = composePublicSite(source({ showHours: false, showServices: false, showTeam: false, showRequestButton: false }));
    expect(site.hours).toBeNull();
    expect(site.priceList).toBeNull();
    expect(site.dentists).toBeNull();
    expect(site.acceptsRequests).toBe(false);
  });
  it("shows exact prices only when prices are switched on", () => {
    expect(composePublicSite(source({ showPrices: true })).priceList?.[0].items).toEqual([{ name: "Pregled", price: "2.500 RSD" }]);
    expect(composePublicSite(source()).priceList?.[0].items).toEqual([{ name: "Pregled", price: "Cena na upit" }]);
  });
  it("falls back to the default colour", () => {
    expect(composePublicSite(source({ color: "unknown" })).colorHex).toBe("#2f7d6d");
  });
  it("points photos at the website's /site-photos route; dentists without a photo get none", () => {
    const site = composePublicSite(source({
      coverPhotoId: "c1", galleryPhotoIds: ["g1", "g2"],
      dentists: [{ name: "dr A", photoId: "d1" }, { name: "dr B", photoId: null }],
    }));
    expect(site.coverPhoto).toBe("/site-photos/osmeh/c1");
    expect(site.gallery).toEqual(["/site-photos/osmeh/g1", "/site-photos/osmeh/g2"]);
    expect(site.dentists).toEqual([{ name: "dr A", photo: "/site-photos/osmeh/d1" }, { name: "dr B", photo: null }]);
  });
});

describe("price list", () => {
  const p = (name: string, category: string | null, rsd: number | null) => ({ name, category, pricePara: rsd === null ? null : BigInt(rsd * 100) });
  const services = [
    p("Krunica", "3 Fiksna protetika", 22000), p("Privremena kruna", "3 Fiksna protetika", 6000),
    p("Pregled", "1 Pregledi", 2500), p("OPTG snimak", "10 Rentgen", 3000),
    p("Konsultacija", null, null), p("Plomba", "2 Konzervativa", 4500),
  ];

  it("keeps every service, grouped by category, ordered by the leading number (shown without it)", () => {
    const list = groupPriceList(services, []);
    expect(list.map((c) => c.name)).toEqual(["Pregledi", "Konzervativa", "Fiksna protetika", "Rentgen", "Ostale usluge"]);
    expect(list.flatMap((c) => c.items)).toHaveLength(services.length);
  });
  it("gives each category its lowest price and an anchor", () => {
    const fiksna = groupPriceList(services, []).find((c) => c.name === "Fiksna protetika")!;
    expect(fiksna.fromPrice).toBe("od 6.000 RSD");
    expect(fiksna.anchor).toBe("fiksna-protetika");
    expect(fiksna.items).toEqual([{ name: "Krunica", price: "22.000 RSD" }, { name: "Privremena kruna", price: "6.000 RSD" }]);
  });
  it("leaves out hidden categories; services without a price or category still appear", () => {
    const list = groupPriceList(services, ["10 Rentgen"]);
    expect(list.some((c) => c.name === "Rentgen")).toBe(false);
    const other = list.find((c) => c.name === "Ostale usluge")!;
    expect(other.fromPrice).toBeNull();
    expect(other.items).toEqual([{ name: "Konsultacija", price: "Cena na upit" }]);
  });
  it("handles an empty price list", () => {
    expect(groupPriceList([], [])).toEqual([]);
  });
});

describe("chat numbers", () => {
  it.each([
    ["064 123 4567", "381641234567"], ["+381 64 123 4567", "381641234567"], ["00381641234567", "381641234567"],
    ["021/444-555", "38121444555"], ["+43 660 1234567", "436601234567"],
  ])("%s → %s", (phone, digits) => {
    expect(toInternationalDigits(phone)).toBe(digits);
  });
  it("rejects empty and implausible numbers", () => {
    expect(toInternationalDigits(null)).toBeNull();
    expect(toInternationalDigits("123")).toBeNull();
  });
  it("sends chat links, logo and raw hours only when set or switched on", () => {
    const site = composePublicSite(source({ viberPhone: "064 123 4567", logoPhotoId: "l1" }));
    expect(site.contact.viber).toBe("381641234567");
    expect(site.contact.whatsapp).toBeNull();
    expect(site.logo).toBe("/site-photos/osmeh/l1");
    expect(composePublicSite(source({ showHours: false })).openingHours).toBeNull();
  });
});
