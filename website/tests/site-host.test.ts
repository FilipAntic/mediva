import { describe, expect, it } from "vitest";
import { siteSlugFromHost } from "@/lib/site-host";

describe("site from host", () => {
  it("finds the clinic from a first-level subdomain", () => {
    expect(siteSlugFromHost("osmeh.mediva.rs", "mediva.rs")).toBe("osmeh");
    expect(siteSlugFromHost("Osmeh.Mediva.rs", "mediva.rs")).toBe("osmeh");
    expect(siteSlugFromHost("osmeh.localhost:3200", "localhost:3200")).toBe("osmeh");
  });
  it("ignores the root, reserved names, deeper levels and other domains", () => {
    expect(siteSlugFromHost("mediva.rs", "mediva.rs")).toBeNull();
    expect(siteSlugFromHost("www.mediva.rs", "mediva.rs")).toBeNull();
    expect(siteSlugFromHost("a.osmeh.mediva.rs", "mediva.rs")).toBeNull();
    expect(siteSlugFromHost("osmeh.mediva.com", "mediva.rs")).toBeNull();
    expect(siteSlugFromHost("ab.mediva.rs", "mediva.rs")).toBeNull();
  });
  it("is off without a configured root domain or host", () => {
    expect(siteSlugFromHost("osmeh.mediva.rs", null)).toBeNull();
    expect(siteSlugFromHost(null, "mediva.rs")).toBeNull();
  });
});
