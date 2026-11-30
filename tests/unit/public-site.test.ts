import { describe, expect, it } from "vitest";
import { checkSiteSlugFormat, composePublicSite, suggestSiteSlug, summarizeWorkingHours, MAX_PUBLIC_SERVICES, type PublicSiteSource } from "@/server/services/site/public-site";

const source = (over: Partial<PublicSiteSource> = {}): PublicSiteSource => ({
  slug: "osmeh", look: "svetao", color: "teal", about: "Porodična ordinacija.",
  showHours: true, showServices: true, showPrices: false, showTeam: true, showRequestButton: true,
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
    expect(site.services).toBeNull();
    expect(site.dentists).toBeNull();
    expect(site.acceptsRequests).toBe(false);
  });
  it("shows prices only when switched on, as 'od … RSD'", () => {
    expect(composePublicSite(source()).services).toEqual([{ name: "Pregled", price: null }]);
    expect(composePublicSite(source({ showPrices: true })).services).toEqual([{ name: "Pregled", price: "od 2.500 RSD" }]);
  });
  it("limits the service list and falls back to the default colour", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ name: `Usluga ${i}`, category: null, pricePara: null }));
    const site = composePublicSite(source({ services: many, color: "unknown" }));
    expect(site.services).toHaveLength(MAX_PUBLIC_SERVICES);
    expect(site.colorHex).toBe("#2f7d6d");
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
