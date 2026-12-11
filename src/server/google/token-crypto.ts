import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { TOKEN_ENCRYPTION_KEY_BYTES } from "./config";

/**
 * Encryption of Google refresh tokens at rest (AES-256-GCM: confidential and tamper-evident).
 * Stored format: "v1.<iv>.<auth tag>.<ciphertext>", each part base64url. The version prefix lets a
 * future format or key rotation coexist with stored values.
 */
const FORMAT_VERSION = "v1";
const ALGORITHM = "aes-256-gcm";
/** 96-bit IV, the size GCM is designed for; random per encryption. */
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

export class TokenDecryptionError extends Error {
  constructor(reason: string) {
    super(`Stored Google token could not be decrypted: ${reason}`);
    this.name = "TokenDecryptionError";
  }
}

export function encryptToken(token: string, key: Buffer): string {
  assertKeyLength(key);
  if (!token) throw new Error("Refusing to encrypt an empty Google token");
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_BYTES });
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [FORMAT_VERSION, iv, cipher.getAuthTag(), ciphertext]
    .map((part) => (typeof part === "string" ? part : part.toString("base64url")))
    .join(".");
}

export function decryptToken(stored: string, key: Buffer): string {
  assertKeyLength(key);
  const parts = stored.split(".");
  if (parts.length !== 4) throw new TokenDecryptionError("unexpected format");
  const [version, ivPart, tagPart, ciphertextPart] = parts;
  if (version !== FORMAT_VERSION) throw new TokenDecryptionError("unknown format version");
  const iv = Buffer.from(ivPart, "base64url");
  const authTag = Buffer.from(tagPart, "base64url");
  if (iv.length !== IV_BYTES || authTag.length !== AUTH_TAG_BYTES) throw new TokenDecryptionError("unexpected format");
  try {
    const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_BYTES });
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(Buffer.from(ciphertextPart, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    // GCM authentication failed: wrong key or a changed value. The cause carries no extra information.
    throw new TokenDecryptionError("wrong key or the value was changed");
  }
}

function assertKeyLength(key: Buffer): void {
  if (key.length !== TOKEN_ENCRYPTION_KEY_BYTES) {
    throw new Error(`Google token encryption key must be ${TOKEN_ENCRYPTION_KEY_BYTES} bytes`);
  }
}
