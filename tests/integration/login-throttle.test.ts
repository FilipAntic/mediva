import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { auditSystem } from "@/server/audit";
import {
  LOGIN_FAILURES_PER_EMAIL,
  LOGIN_FAILURES_PER_IP,
  LOGIN_THROTTLE_WINDOW_MS,
  mayAttemptLogin,
} from "@/server/services/login-throttle";

const newEmailHash = () => randomUUID().slice(0, 16);
// Unique per test so rows from other tests or earlier runs never count.
const newIp = () => `test-${randomUUID()}`;

async function recordFailures(count: number, entry: { emailHash: () => string; ip: string | null }) {
  for (let n = 0; n < count; n++) {
    await auditSystem({ action: "auth.login_failed", metadata: { emailHash: entry.emailHash(), reason: "invalid_credentials" }, ip: entry.ip });
  }
}

describe("login throttle", () => {
  it("allows sign-in while an address has fewer failures than the limit", async () => {
    const emailHash = newEmailHash();
    await recordFailures(LOGIN_FAILURES_PER_EMAIL - 1, { emailHash: () => emailHash, ip: newIp() });

    expect(await mayAttemptLogin({ emailHash, ip: newIp() })).toBe(true);
  });

  it("blocks an address that reached the limit, from any IP", async () => {
    const emailHash = newEmailHash();
    await recordFailures(LOGIN_FAILURES_PER_EMAIL, { emailHash: () => emailHash, ip: newIp() });

    expect(await mayAttemptLogin({ emailHash, ip: newIp() })).toBe(false);
  });

  it("allows the address again once the window has passed", async () => {
    const emailHash = newEmailHash();
    await recordFailures(LOGIN_FAILURES_PER_EMAIL, { emailHash: () => emailHash, ip: newIp() });

    const afterWindow = new Date(Date.now() + LOGIN_THROTTLE_WINDOW_MS + 1000);
    expect(await mayAttemptLogin({ emailHash, ip: newIp() }, afterWindow)).toBe(true);
  });

  it("counts each address separately", async () => {
    const blockedEmailHash = newEmailHash();
    await recordFailures(LOGIN_FAILURES_PER_EMAIL, { emailHash: () => blockedEmailHash, ip: newIp() });

    expect(await mayAttemptLogin({ emailHash: newEmailHash(), ip: newIp() })).toBe(true);
  });

  it("blocks an IP that failed on many different addresses", async () => {
    const ip = newIp();
    await recordFailures(LOGIN_FAILURES_PER_IP, { emailHash: newEmailHash, ip });

    expect(await mayAttemptLogin({ emailHash: newEmailHash(), ip })).toBe(false);
  });

  it("allows an IP just below its limit", async () => {
    const ip = newIp();
    await recordFailures(LOGIN_FAILURES_PER_IP - 1, { emailHash: newEmailHash, ip });

    expect(await mayAttemptLogin({ emailHash: newEmailHash(), ip })).toBe(true);
  });

  it("checks only the address when the IP is unknown", async () => {
    expect(await mayAttemptLogin({ emailHash: newEmailHash(), ip: null })).toBe(true);
  });

  it("does not count successful sign-ins or throttled attempts as failures", async () => {
    const emailHash = newEmailHash();
    const ip = newIp();
    for (let n = 0; n < LOGIN_FAILURES_PER_EMAIL; n++) {
      await auditSystem({ action: "auth.login_throttled", metadata: { emailHash }, ip });
      await auditSystem({ action: "auth.login", ip });
    }

    expect(await mayAttemptLogin({ emailHash, ip })).toBe(true);
  });
});
