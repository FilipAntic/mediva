import { describe, expect, it } from "vitest";
import { signupVerticalFromParam } from "@/lib/institution";

describe("sign-up link from the website", () => {
  it("za=laboratorija chooses a laboratory", () => {
    expect(signupVerticalFromParam("laboratorija")).toBe("laboratory");
  });

  it("anything else is a dental clinic", () => {
    expect(signupVerticalFromParam(undefined)).toBe("dental");
    expect(signupVerticalFromParam("nesto")).toBe("dental");
    expect(signupVerticalFromParam(["laboratorija", "x"])).toBe("dental");
  });
});
