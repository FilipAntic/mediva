import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "@/server/env";

describe("env.platformPasskeysEnabled", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is on only when PLATFORM_PASSKEYS_ENABLED is exactly 'true'", () => {
    vi.stubEnv("PLATFORM_PASSKEYS_ENABLED", "true");
    expect(env.platformPasskeysEnabled).toBe(true);
  });

  it("is off when the variable is not set", () => {
    vi.stubEnv("PLATFORM_PASSKEYS_ENABLED", undefined);
    expect(env.platformPasskeysEnabled).toBe(false);
  });

  it("is off for any other value", () => {
    for (const value of ["false", "", "TRUE", "1", "yes"]) {
      vi.stubEnv("PLATFORM_PASSKEYS_ENABLED", value);
      expect(env.platformPasskeysEnabled).toBe(false);
    }
  });
});
