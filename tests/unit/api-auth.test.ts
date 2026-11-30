import { describe, expect, it } from "vitest";
import { isBearerAuthorized, MIN_SHARED_SECRET_LENGTH } from "@/server/api-auth";

const secret = "s".repeat(MIN_SHARED_SECRET_LENGTH);

describe("server-to-server bearer check", () => {
  it("accepts the exact secret", () => {
    expect(isBearerAuthorized(`Bearer ${secret}`, secret)).toBe(true);
  });
  it("rejects a wrong, missing or differently formatted header", () => {
    expect(isBearerAuthorized(`Bearer ${"x".repeat(MIN_SHARED_SECRET_LENGTH)}`, secret)).toBe(false);
    expect(isBearerAuthorized(null, secret)).toBe(false);
    expect(isBearerAuthorized(secret, secret)).toBe(false);
  });
  it("authorizes nothing when the secret is missing or too short", () => {
    expect(isBearerAuthorized("Bearer ", "")).toBe(false);
    expect(isBearerAuthorized("Bearer short", "short")).toBe(false);
    expect(isBearerAuthorized("Bearer x", undefined)).toBe(false);
  });
});
