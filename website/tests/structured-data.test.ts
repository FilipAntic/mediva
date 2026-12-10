import { describe, expect, it } from "vitest";
import { organizationLd } from "@/lib/structured-data";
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
