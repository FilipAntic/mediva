import { describe, expect, it } from "vitest";
import { AppError } from "@/server/errors";
import { GoogleApiError } from "@/server/google/http";
import {
  connectStateCookieValue,
  googleConnectReturnUrl,
  isValidConnectState,
  outcomeForConnectError,
} from "@/server/google/connect-state";

const tenantId = "11111111-1111-4111-8111-111111111111";
const otherTenantId = "22222222-2222-4222-8222-222222222222";
const nonce = "kX3v9Qd2_random-nonce-from-the-connect-route";

describe("Google connect state (CSRF check)", () => {
  it("accepts the state Google returned when it matches the cookie and the clinic", () => {
    expect(isValidConnectState(connectStateCookieValue(nonce, tenantId), nonce, tenantId)).toBe(true);
  });

  it("rejects a different state", () => {
    expect(isValidConnectState(connectStateCookieValue(nonce, tenantId), `${nonce}x`, tenantId)).toBe(false);
    expect(isValidConnectState(connectStateCookieValue(nonce, tenantId), nonce.replace("k", "K"), tenantId)).toBe(false);
  });

  it("rejects the answer when the doctor switched to another clinic in the meantime", () => {
    expect(isValidConnectState(connectStateCookieValue(nonce, tenantId), nonce, otherTenantId)).toBe(false);
  });

  it("rejects a missing cookie or a missing state", () => {
    expect(isValidConnectState(undefined, nonce, tenantId)).toBe(false);
    expect(isValidConnectState(connectStateCookieValue(nonce, tenantId), null, tenantId)).toBe(false);
    expect(isValidConnectState("", "", tenantId)).toBe(false);
  });

  it("rejects a malformed cookie", () => {
    expect(isValidConnectState(nonce, nonce, tenantId)).toBe(false);
    expect(isValidConnectState(`.${tenantId}`, "", tenantId)).toBe(false);
  });

  it("builds the return address with the outcome", () => {
    expect(googleConnectReturnUrl("https://app.mediva.rs", "connected")).toBe("https://app.mediva.rs/calendar?google=connected");
  });
});

describe("connect failure → message for the doctor", () => {
  it("maps a refused doctor to forbidden and unticked calendar access to scope_missing", () => {
    expect(outcomeForConnectError(new AppError("FORBIDDEN", "x"))).toBe("forbidden");
    expect(outcomeForConnectError(new AppError("VALIDATION", "x"))).toBe("scope_missing");
  });

  it("maps Google failures and anything unexpected to failed", () => {
    expect(outcomeForConnectError(new GoogleApiError("token exchange", 400, "invalid_grant"))).toBe("failed");
    expect(outcomeForConnectError(new Error("boom"))).toBe("failed");
    expect(outcomeForConnectError(new AppError("CONFLICT", "x"))).toBe("failed");
  });
});
