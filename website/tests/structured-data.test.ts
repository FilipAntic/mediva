import { describe, expect, it } from "vitest";
import { articleAuthorLd, organizationLd, planOffersLd, softwareLd } from "@/lib/structured-data";
import { availableDentalModuleKeys } from "@/lib/software-ld";
import { PUBLIC_PLANS } from "@/content/plans";
import { SITE_URL } from "@/lib/site";

describe("organization structured data", () => {
  it("names the logo, so search engines can show the Mediva mark", () => {
    const org = organizationLd({ description: "Opis", contactEmail: null });
    expect(org.logo).toBe(`${SITE_URL}/mediva-logo.png`);
  });

  it("links the official social profiles, so search engines tie them to this site", () => {
    const org = organizationLd({ description: "Opis", contactEmail: null });
    expect(org.sameAs).toEqual([
      "https://www.linkedin.com/company/mediva-rs/",
      "https://www.instagram.com/mediva_rs/",
      "https://www.facebook.com/profile.php?id=61597051297844",
    ]);
  });

  it("names the founder with a link to their public profile", () => {
    const org = organizationLd({ description: "Opis", contactEmail: null });
    expect(org.founder).toEqual({ "@type": "Person", name: "Filip Antić", sameAs: "https://www.linkedin.com/in/antic-filip/" });
  });

  it("includes the contact e-mail only when one is configured", () => {
    expect(organizationLd({ description: "Opis", contactEmail: "office@mediva.rs" }).email).toBe("office@mediva.rs");
    expect(organizationLd({ description: "Opis", contactEmail: null })).not.toHaveProperty("email");
  });
});

describe("software structured data", () => {
  const plans = [
    { name: "Free", priceMonthlyEur: 0 },
    { name: "Pro", priceMonthlyEur: 20, priceYearlyEur: 220 },
    { name: "Klinika", priceMonthlyEur: null },
  ];

  it("gives every plan with a public price as an offer in euros", () => {
    const offers = planOffersLd(plans);
    expect(offers.map((o) => [o.name, o.price, o.priceCurrency])).toEqual([["Free", 0, "EUR"], ["Pro", 20, "EUR"]]);
  });

  it("leaves out a plan priced on request instead of inventing a price", () => {
    expect(planOffersLd([{ name: "Klinika", priceMonthlyEur: null }])).toEqual([]);
  });

  it("adds the yearly price next to the monthly one when there is one", () => {
    const [free, pro] = planOffersLd(plans);
    expect(free.priceSpecification.map((p) => [p.price, p.unitCode])).toEqual([[0, "MON"]]);
    expect(pro.priceSpecification.map((p) => [p.price, p.unitCode])).toEqual([[20, "MON"], [220, "ANN"]]);
  });

  it("uses the same prices as the pricing page", () => {
    const offers = planOffersLd(PUBLIC_PLANS.map((p) => ({ ...p, name: p.key })));
    expect(offers.map((o) => o.price)).toEqual(PUBLIC_PLANS.filter((p) => p.priceMonthlyEur !== null).map((p) => p.priceMonthlyEur));
  });

  it("names Serbia as the market and lists features and offers only when given", () => {
    const bare = softwareLd({ locale: "sr", description: "Opis" });
    expect(bare.areaServed).toEqual({ "@type": "Country", name: "Serbia" });
    expect(bare).not.toHaveProperty("featureList");
    expect(bare).not.toHaveProperty("offers");
    const full = softwareLd({ locale: "en", description: "Opis", featureList: ["Scheduling"], offers: planOffersLd(plans) });
    expect(full.featureList).toEqual(["Scheduling"]);
    expect(full.offers).toHaveLength(2);
  });

  it("lists only the dental modules that are available today", () => {
    const keys = availableDentalModuleKeys();
    expect(keys).toContain("scheduling");
    expect(keys).not.toContain("laboratory");
    expect(keys).not.toContain("communication");
  });
});

describe("article author", () => {
  it("names the Mediva organization for articles by the Mediva team", () => {
    for (const byline of ["Mediva tim", "Mediva team"]) {
      expect(articleAuthorLd(byline, "https://x/sr/o-nama")).toEqual({ "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "Mediva", url: "https://x/sr/o-nama" });
    }
  });

  it("names a person for any other byline", () => {
    expect(articleAuthorLd("Dr Ana Petrović", "https://x/sr/o-nama")).toEqual({ "@type": "Person", name: "Dr Ana Petrović" });
  });
});
