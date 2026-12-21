import { describe, expect, it, vi } from "vitest";
import { LABORATORY_PATHNAME, startFreeHrefFor } from "@/content/plans";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import sitemap from "@/app/sitemap";
import { routing } from "@/i18n/routing";
import { softwareLd } from "@/lib/structured-data";
import sr from "../messages/sr.json";
import en from "../messages/en.json";

// The real URL builder needs Next's navigation, which does not load in unit tests; the paths are checked below.
vi.mock("@/lib/seo", () => ({ absoluteUrl: (href: unknown, locale: string) => `${locale}:${typeof href === "string" ? href : JSON.stringify(href)}` }));

const SIGNUP = "https://app.example.com/signup";

describe("page for microbiology laboratories", () => {
  it("opens the sign-up with a laboratory preselected; every other page the usual one", () => {
    expect(startFreeHrefFor("laboratory", SIGNUP)).toBe(`${SIGNUP}?za=laboratorija`);
    expect(startFreeHrefFor("laboratory", `${SIGNUP}?ref=1`)).toBe(`${SIGNUP}?ref=1&za=laboratorija`);
    expect(startFreeHrefFor("dental", SIGNUP)).toBe(SIGNUP);
  });

  it("falls back to the contact page without a sign-up address", () => {
    expect(startFreeHrefFor("laboratory", null)).toBe("/contact");
  });

  it("is in the sitemap in both languages", () => {
    const urls = sitemap().map((entry) => entry.url);

    expect(urls).toEqual(expect.arrayContaining([`sr:${LABORATORY_PATHNAME}`, `en:${LABORATORY_PATHNAME}`]));
    expect(routing.pathnames[LABORATORY_PATHNAME].sr).toBe("/resenja/mikrobioloske-laboratorije");
  });

  it("describes itself to search engines as laboratory software", () => {
    expect(softwareLd({ locale: "sr", description: "Opis", audience: "laboratory" }).applicationSubCategory).toBe("Softver za mikrobiološke laboratorije");
    expect(softwareLd({ locale: "sr", description: "Opis" }).applicationSubCategory).toBe("Softver za stomatološke ordinacije");
  });
});

describe("dentists and laboratories are not mixed up", () => {
  it("the main menu and the home page stay dental", () => {
    expect(NAV_ITEMS.map((item) => item.href)).not.toContain(LABORATORY_PATHNAME);
    expect(JSON.stringify(sr.home)).not.toMatch(/laboratorij/i);
    expect(JSON.stringify(en.home)).not.toMatch(/laborator/i);
  });

  it("the laboratory page says plainly what it does not cover", () => {
    expect(sr.labPage.scope.notCovered.items.join(" ")).toMatch(/Biohemiju.*analizatora.*Zubotehničke/);
    expect(en.labPage.scope.notCovered.items.join(" ")).toMatch(/Biochemistry.*analysers.*Dental technician/);
  });

  it("no client is named", () => {
    expect(JSON.stringify([sr, en])).not.toMatch(/biohem(?!i)/i);
  });
});
