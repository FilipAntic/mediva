import { describe, expect, it } from "vitest";
import { siteSlugFromHost } from "@/lib/site-host";

describe("site from host", () => {
  it("finds the clinic from a first-level subdomain", () => {
    expect(siteSlugFromHost("osmeh.medora.rs", "medora.rs")).toBe("osmeh");
    expect(siteSlugFromHost("Osmeh.Medora.rs", "medora.rs")).toBe("osmeh");
    expect(siteSlugFromHost("osmeh.localhost:3200", "localhost:3200")).toBe("osmeh");
  });
  it("ignores the root, reserved names, deeper levels and other domains", () => {
    expect(siteSlugFromHost("medora.rs", "medora.rs")).toBeNull();
    expect(siteSlugFromHost("www.medora.rs", "medora.rs")).toBeNull();
    expect(siteSlugFromHost("a.osmeh.medora.rs", "medora.rs")).toBeNull();
    expect(siteSlugFromHost("osmeh.medora.com", "medora.rs")).toBeNull();
    expect(siteSlugFromHost("ab.medora.rs", "medora.rs")).toBeNull();
  });
  it("is off without a configured root domain or host", () => {
    expect(siteSlugFromHost("osmeh.medora.rs", null)).toBeNull();
    expect(siteSlugFromHost(null, "medora.rs")).toBeNull();
  });
});
