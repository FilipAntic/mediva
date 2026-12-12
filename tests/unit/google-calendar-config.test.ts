import { describe, expect, it } from "vitest";
import { InvalidGoogleCalendarConfigError, readGoogleCalendarConfig } from "@/server/google/config";

const validKey = Buffer.alloc(32, 7).toString("base64");
const complete = {
  GOOGLE_CLIENT_ID: "123-abc.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "client-secret",
  GOOGLE_TOKEN_ENCRYPTION_KEY: validKey,
};

describe("Google Calendar configuration", () => {
  it("returns the configuration when all three variables are valid", () => {
    const config = readGoogleCalendarConfig(complete);
    expect(config?.clientId).toBe(complete.GOOGLE_CLIENT_ID);
    expect(config?.clientSecret).toBe("client-secret");
    expect(config?.tokenEncryptionKey.length).toBe(32);
  });

  it("returns null (feature off) when none of the variables is set", () => {
    expect(readGoogleCalendarConfig({})).toBeNull();
    expect(readGoogleCalendarConfig({ GOOGLE_CLIENT_ID: " ", GOOGLE_CLIENT_SECRET: "", GOOGLE_TOKEN_ENCRYPTION_KEY: undefined })).toBeNull();
  });

  it("fails and names the missing variable when only some are set", () => {
    const partial = { ...complete, GOOGLE_CLIENT_SECRET: undefined };
    expect(() => readGoogleCalendarConfig(partial)).toThrow(InvalidGoogleCalendarConfigError);
    expect(() => readGoogleCalendarConfig(partial)).toThrow(/GOOGLE_CLIENT_SECRET/);
  });

  it("rejects a client id that is not a Google OAuth client id", () => {
    expect(() => readGoogleCalendarConfig({ ...complete, GOOGLE_CLIENT_ID: "not-a-client-id" })).toThrow(/GOOGLE_CLIENT_ID/);
  });

  it("rejects an encryption key that is not 32 bytes of base64", () => {
    const shortKey = Buffer.alloc(16, 1).toString("base64");
    expect(() => readGoogleCalendarConfig({ ...complete, GOOGLE_TOKEN_ENCRYPTION_KEY: shortKey })).toThrow(/GOOGLE_TOKEN_ENCRYPTION_KEY/);
    expect(() => readGoogleCalendarConfig({ ...complete, GOOGLE_TOKEN_ENCRYPTION_KEY: "%%%not base64%%%" })).toThrow(/GOOGLE_TOKEN_ENCRYPTION_KEY/);
  });

  it("never puts secret values in the error message", () => {
    const badKey = "secret-looking-but-wrong";
    expect(() => readGoogleCalendarConfig({ ...complete, GOOGLE_TOKEN_ENCRYPTION_KEY: badKey })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(badKey) }),
    );
  });
});
