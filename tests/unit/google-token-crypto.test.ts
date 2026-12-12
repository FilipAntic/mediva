import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken, TokenDecryptionError } from "@/server/google/token-crypto";

const key = Buffer.alloc(32, 7);
const otherKey = Buffer.alloc(32, 8);
const refreshToken = "1//0g-example-refresh-token";

describe("refresh token encryption", () => {
  it("decrypts what it encrypted", () => {
    expect(decryptToken(encryptToken(refreshToken, key), key)).toBe(refreshToken);
  });

  it("never contains the token in plain text", () => {
    expect(encryptToken(refreshToken, key)).not.toContain(refreshToken);
  });

  it("produces a different ciphertext each time for the same token", () => {
    expect(encryptToken(refreshToken, key)).not.toBe(encryptToken(refreshToken, key));
  });

  it("rejects a token encrypted with another key", () => {
    expect(() => decryptToken(encryptToken(refreshToken, otherKey), key)).toThrow(TokenDecryptionError);
  });

  it("rejects a ciphertext that was changed", () => {
    const encrypted = encryptToken(refreshToken, key);
    const [version, iv, tag, ciphertext] = encrypted.split(".");
    const flipped = (ciphertext[0] === "A" ? "B" : "A") + ciphertext.slice(1);
    expect(() => decryptToken([version, iv, tag, flipped].join("."), key)).toThrow(TokenDecryptionError);
  });

  it("rejects malformed or unknown-version values", () => {
    expect(() => decryptToken("", key)).toThrow(TokenDecryptionError);
    expect(() => decryptToken("not-encrypted", key)).toThrow(TokenDecryptionError);
    expect(() => decryptToken(encryptToken(refreshToken, key).replace(/^v1\./, "v9."), key)).toThrow(TokenDecryptionError);
  });

  it("refuses an empty token and a key that is not 32 bytes", () => {
    expect(() => encryptToken("", key)).toThrow();
    expect(() => encryptToken(refreshToken, Buffer.alloc(16))).toThrow(/32 bytes/);
    expect(() => decryptToken(encryptToken(refreshToken, key), Buffer.alloc(16))).toThrow(/32 bytes/);
  });

  it("does not put the stored value in its error message", () => {
    const encrypted = encryptToken(refreshToken, otherKey);
    expect(() => decryptToken(encrypted, key)).toThrow(expect.objectContaining({ message: expect.not.stringContaining(encrypted) }));
  });
});
