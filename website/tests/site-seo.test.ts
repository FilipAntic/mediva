import { describe, expect, it } from "vitest";
import { isHiddenFromSearch, parseSiteList } from "@/lib/site-seo";

describe("clinic-site search visibility", () => {
  it("parses a comma-separated list, ignoring spaces, case and empty entries", () => {
    expect([...parseSiteList(" osmeh-demo, Filip-Test ,,")]).toEqual(["osmeh-demo", "filip-test"]);
    expect(parseSiteList(undefined).size).toBe(0);
  });
  it("hides only the listed test sites; real clinics stay visible", () => {
    expect(isHiddenFromSearch("osmeh-demo", "osmeh-demo,filip-test")).toBe(true);
    expect(isHiddenFromSearch("Filip-Test", "osmeh-demo,filip-test")).toBe(true);
    expect(isHiddenFromSearch("jevtic", "osmeh-demo,filip-test")).toBe(false);
    expect(isHiddenFromSearch("jevtic", undefined)).toBe(false);
  });
});
