import { describe, expect, it } from "vitest";
import { signupSourceFromParam } from "@/lib/signup-source";

describe("sign-up source from the link", () => {
  it("accepts a known campaign", () => {
    expect(signupSourceFromParam("meta")).toBe("meta");
  });

  it("ignores a missing value", () => {
    expect(signupSourceFromParam(undefined)).toBeNull();
  });

  it("ignores values that are not on the list", () => {
    expect(signupSourceFromParam("google")).toBeNull();
    expect(signupSourceFromParam("META")).toBeNull();
  });

  it("uses the first value when the parameter is repeated", () => {
    expect(signupSourceFromParam(["meta", "other"])).toBe("meta");
  });
});
