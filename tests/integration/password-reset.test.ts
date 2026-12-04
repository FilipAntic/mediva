import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { auditSystem } from "@/server/audit";
import { mayRequestPasswordReset, RESET_EMAILS_PER_WINDOW, RESET_WINDOW_MS } from "@/server/services/password-reset";

describe("password reset throttle", () => {
  it("allows a few reset e-mails per address, then stops until the window passes", async () => {
    const hash = randomUUID().slice(0, 16);
    for (let n = 0; n < RESET_EMAILS_PER_WINDOW; n++) {
      expect(await mayRequestPasswordReset(hash)).toBe(true);
      await auditSystem({ action: "auth.password_reset_requested", metadata: { emailHash: hash } });
    }
    expect(await mayRequestPasswordReset(hash)).toBe(false);
    expect(await mayRequestPasswordReset(hash, new Date(Date.now() + RESET_WINDOW_MS + 1000))).toBe(true);
  });
  it("counts each address separately", async () => {
    expect(await mayRequestPasswordReset(randomUUID().slice(0, 16))).toBe(true);
  });
});
