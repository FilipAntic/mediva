import { describe, expect, it } from "vitest";
import { parseIndexNowKey } from "@/lib/indexnow";

describe("IndexNow key", () => {
  it("accepts a key of letters, digits and dashes", () => {
    expect(parseIndexNowKey("a1b2c3d4e5f6")).toBe("a1b2c3d4e5f6");
  });

  it("trims surrounding whitespace", () => {
    expect(parseIndexNowKey("  a1b2c3d4e5f6\n")).toBe("a1b2c3d4e5f6");
  });

  it("is off when the variable is unset or empty", () => {
    expect(parseIndexNowKey(undefined)).toBeNull();
    expect(parseIndexNowKey("  ")).toBeNull();
  });

  it("rejects a key that is too short, too long or has other characters", () => {
    expect(parseIndexNowKey("abc1234")).toBeNull();
    expect(parseIndexNowKey("a".repeat(129))).toBeNull();
    expect(parseIndexNowKey("abc12345!")).toBeNull();
  });

  it("accepts the shortest and longest allowed keys", () => {
    expect(parseIndexNowKey("a".repeat(8))).toBe("a".repeat(8));
    expect(parseIndexNowKey("a".repeat(128))).toBe("a".repeat(128));
  });
});
