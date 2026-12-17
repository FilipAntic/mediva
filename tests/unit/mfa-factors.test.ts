import { describe, expect, it } from "vitest";
import { summarizeMfaFactors, type MfaFactor } from "@/server/auth/mfa-factors";

function factor(overrides: Partial<MfaFactor> & Pick<MfaFactor, "id">): MfaFactor {
  return { factor_type: "totp", status: "verified", created_at: "2026-12-01T10:00:00Z", ...overrides };
}

describe("summarizeMfaFactors", () => {
  it("reports nothing set up when there are no factors", () => {
    expect(summarizeMfaFactors([])).toEqual({ verifiedTotpFactorId: null, passkeys: [], unverifiedFactorIds: [] });
  });

  it("finds a verified authenticator app", () => {
    const summary = summarizeMfaFactors([factor({ id: "totp-1" })]);
    expect(summary.verifiedTotpFactorId).toBe("totp-1");
    expect(summary.passkeys).toEqual([]);
  });

  it("lists verified passkeys oldest first with their names", () => {
    const summary = summarizeMfaFactors([
      factor({ id: "pk-phone", factor_type: "webauthn", friendly_name: "Telefon", created_at: "2026-12-05T10:00:00Z" }),
      factor({ id: "pk-laptop", factor_type: "webauthn", friendly_name: "Laptop", created_at: "2026-12-02T10:00:00Z" }),
    ]);
    expect(summary.passkeys).toEqual([
      { id: "pk-laptop", name: "Laptop", createdAtUtc: "2026-12-02T10:00:00Z" },
      { id: "pk-phone", name: "Telefon", createdAtUtc: "2026-12-05T10:00:00Z" },
    ]);
    expect(summary.verifiedTotpFactorId).toBeNull();
  });

  it("names a passkey without a name 'Passkey'", () => {
    const summary = summarizeMfaFactors([
      factor({ id: "pk-1", factor_type: "webauthn" }),
      factor({ id: "pk-2", factor_type: "webauthn", friendly_name: "   " }),
    ]);
    expect(summary.passkeys.map((p) => p.name)).toEqual(["Passkey", "Passkey"]);
  });

  it("reports both methods when the user has an app and a passkey", () => {
    const summary = summarizeMfaFactors([factor({ id: "totp-1" }), factor({ id: "pk-1", factor_type: "webauthn" })]);
    expect(summary.verifiedTotpFactorId).toBe("totp-1");
    expect(summary.passkeys.map((p) => p.id)).toEqual(["pk-1"]);
  });

  it("keeps unfinished enrollments out of the methods and lists them for cleanup", () => {
    const summary = summarizeMfaFactors([
      factor({ id: "totp-pending", status: "unverified" }),
      factor({ id: "pk-pending", factor_type: "webauthn", status: "unverified" }),
    ]);
    expect(summary.verifiedTotpFactorId).toBeNull();
    expect(summary.passkeys).toEqual([]);
    expect(summary.unverifiedFactorIds).toEqual(["totp-pending", "pk-pending"]);
  });

  it("ignores verified factors of other types such as phone", () => {
    const summary = summarizeMfaFactors([factor({ id: "phone-1", factor_type: "phone" })]);
    expect(summary).toEqual({ verifiedTotpFactorId: null, passkeys: [], unverifiedFactorIds: [] });
  });
});
