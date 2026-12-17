import { describe, expect, it, vi } from "vitest";
import type { MfaFactor } from "@/server/auth/mfa-factors";
import {
  confirmPasskeyEnrollment,
  preparePasskeyEnrollment,
  removePasskey,
  type MfaGateway,
  type PasskeyAuditEntry,
} from "@/server/services/platform-passkeys";

const totp: MfaFactor = { id: "totp-1", factor_type: "totp", status: "verified", created_at: "2026-12-01T10:00:00Z" };
const laptop: MfaFactor = { id: "pk-laptop", factor_type: "webauthn", status: "verified", friendly_name: "Laptop", created_at: "2026-12-02T10:00:00Z" };
const pending: MfaFactor = { id: "pk-pending", factor_type: "webauthn", status: "unverified", friendly_name: "Telefon", created_at: "2026-12-03T10:00:00Z" };

function fakeMfa(factors: MfaFactor[]) {
  const unenrolled: string[] = [];
  const mfa: MfaGateway = {
    listFactors: async () => factors.filter((f) => !unenrolled.includes(f.id)),
    unenroll: async (factorId) => void unenrolled.push(factorId),
  };
  return { mfa, unenrolled };
}

function fakeAudit() {
  const entries: PasskeyAuditEntry[] = [];
  return { entries, recordAudit: vi.fn(async (entry: PasskeyAuditEntry) => void entries.push(entry)) };
}

describe("preparePasskeyEnrollment", () => {
  it("returns the trimmed name and removes unfinished enrollments", async () => {
    const { mfa, unenrolled } = fakeMfa([totp, pending]);
    await expect(preparePasskeyEnrollment(mfa, { name: "  MacBook  " })).resolves.toEqual({ name: "MacBook" });
    expect(unenrolled).toEqual(["pk-pending"]);
  });

  it("rejects an empty name", async () => {
    const { mfa, unenrolled } = fakeMfa([totp]);
    await expect(preparePasskeyEnrollment(mfa, { name: "   " })).rejects.toMatchObject({ code: "VALIDATION" });
    expect(unenrolled).toEqual([]);
  });

  it("rejects a name longer than 40 characters", async () => {
    const { mfa } = fakeMfa([totp]);
    await expect(preparePasskeyEnrollment(mfa, { name: "x".repeat(41) })).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("accepts a name of exactly 40 characters", async () => {
    const { mfa } = fakeMfa([totp]);
    await expect(preparePasskeyEnrollment(mfa, { name: "x".repeat(40) })).resolves.toEqual({ name: "x".repeat(40) });
  });

  it("rejects a name that another passkey already has", async () => {
    const { mfa } = fakeMfa([totp, laptop]);
    await expect(preparePasskeyEnrollment(mfa, { name: "Laptop" })).rejects.toMatchObject({
      code: "VALIDATION",
      fieldErrors: { name: "Već postoji passkey sa ovim nazivom." },
    });
  });
});

describe("confirmPasskeyEnrollment", () => {
  it("records the passkey the browser registered", async () => {
    const { mfa } = fakeMfa([totp, laptop]);
    const { entries, recordAudit } = fakeAudit();
    await confirmPasskeyEnrollment(mfa, "Laptop", recordAudit);
    expect(entries).toEqual([{ action: "platform.passkey_enrolled", entityId: "pk-laptop", metadata: { name: "Laptop" } }]);
  });

  it("fails and records nothing when no verified passkey has that name", async () => {
    const { mfa } = fakeMfa([totp, pending]);
    const { recordAudit } = fakeAudit();
    await expect(confirmPasskeyEnrollment(mfa, "Telefon", recordAudit)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(recordAudit).not.toHaveBeenCalled();
  });
});

describe("removePasskey", () => {
  it("removes the passkey and records who removed which one", async () => {
    const { mfa, unenrolled } = fakeMfa([totp, laptop]);
    const { entries, recordAudit } = fakeAudit();
    await removePasskey(mfa, "pk-laptop", recordAudit);
    expect(unenrolled).toEqual(["pk-laptop"]);
    expect(entries).toEqual([{ action: "platform.passkey_removed", entityId: "pk-laptop", metadata: { name: "Laptop" } }]);
  });

  it("refuses to remove the authenticator app through this path", async () => {
    const { mfa, unenrolled } = fakeMfa([totp, laptop]);
    const { recordAudit } = fakeAudit();
    await expect(removePasskey(mfa, "totp-1", recordAudit)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(unenrolled).toEqual([]);
  });

  it("returns not found for an unknown id", async () => {
    const { mfa } = fakeMfa([totp, laptop]);
    const { recordAudit } = fakeAudit();
    await expect(removePasskey(mfa, "missing", recordAudit)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("refuses to remove the last second factor", async () => {
    const { mfa, unenrolled } = fakeMfa([laptop]);
    const { recordAudit } = fakeAudit();
    await expect(removePasskey(mfa, "pk-laptop", recordAudit)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(unenrolled).toEqual([]);
    expect(recordAudit).not.toHaveBeenCalled();
  });

  it("does not record anything when Supabase fails to remove the passkey", async () => {
    const { mfa } = fakeMfa([totp, laptop]);
    mfa.unenroll = async () => {
      throw new Error("Supabase MFA unenroll failed");
    };
    const { recordAudit } = fakeAudit();
    await expect(removePasskey(mfa, "pk-laptop", recordAudit)).rejects.toThrow("unenroll failed");
    expect(recordAudit).not.toHaveBeenCalled();
  });
});
