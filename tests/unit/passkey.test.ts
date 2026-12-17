import { describe, expect, it } from "vitest";
import { describePasskeyFailure, isPasskeySupported, PASSKEY_CREATION_OVERRIDES, PASSKEY_REQUEST_OVERRIDES } from "@/lib/passkey";

describe("describePasskeyFailure", () => {
  it("asks to wait after too many attempts", () => {
    expect(describePasskeyFailure({ status: 429 })).toBe("Previše pokušaja. Sačekajte malo.");
  });

  it("explains that the device already has a passkey", () => {
    expect(describePasskeyFailure({ code: "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED" })).toBe("Ovaj uređaj već ima passkey za vaš nalog.");
  });

  it("treats a dismissed browser prompt as cancelled", () => {
    const cause = Object.assign(new Error("The operation either timed out or was not allowed."), { name: "NotAllowedError" });
    expect(describePasskeyFailure({ code: "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY", cause })).toMatch(/otkazana/);
  });

  it("treats an aborted ceremony as cancelled", () => {
    expect(describePasskeyFailure({ code: "ERROR_CEREMONY_ABORTED" })).toMatch(/otkazana/);
  });

  it("explains a wrong app address", () => {
    expect(describePasskeyFailure({ code: "ERROR_INVALID_RP_ID" })).toBe("Passkey ne radi na ovoj adresi aplikacije.");
  });

  it("falls back to the app code for anything else", () => {
    expect(describePasskeyFailure({})).toMatch(/kod iz aplikacije/);
    expect(describePasskeyFailure({ status: 422 })).toMatch(/kod iz aplikacije/);
    expect(describePasskeyFailure({ code: "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY", cause: "not an error" })).toMatch(/kod iz aplikacije/);
  });
});

describe("isPasskeySupported", () => {
  it("is true when the browser has the WebAuthn API", () => {
    expect(isPasskeySupported({ PublicKeyCredential: class {} })).toBe(true);
  });

  it("is false when the browser lacks the WebAuthn API", () => {
    expect(isPasskeySupported({})).toBe(false);
  });
});

describe("passkey options", () => {
  it("asks for a passkey on the device, confirmed with biometrics or PIN, not a USB key", () => {
    expect(PASSKEY_CREATION_OVERRIDES.authenticatorSelection).toMatchObject({ authenticatorAttachment: "platform", userVerification: "required" });
    expect(PASSKEY_CREATION_OVERRIDES.hints).toEqual(["client-device"]);
    expect(PASSKEY_CREATION_OVERRIDES.attestation).toBe("none");
  });

  it("requires biometrics or PIN when signing in with a passkey", () => {
    expect(PASSKEY_REQUEST_OVERRIDES).toMatchObject({ hints: ["client-device"], userVerification: "required" });
  });
});
