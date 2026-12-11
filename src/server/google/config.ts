/**
 * Configuration for the one-way Google Calendar sync. All three variables set: the feature is on.
 * None set: the feature is off (connect button hidden). Some set or malformed: a configuration error,
 * so a half-finished deployment fails loudly instead of silently not syncing.
 */
export const GOOGLE_CALENDAR_ENV_NAMES = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_TOKEN_ENCRYPTION_KEY"] as const;

/** AES-256 needs a 32-byte key. */
export const TOKEN_ENCRYPTION_KEY_BYTES = 32;
const GOOGLE_CLIENT_ID_SUFFIX = ".apps.googleusercontent.com";
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

type GoogleCalendarEnvName = (typeof GOOGLE_CALENDAR_ENV_NAMES)[number];
type EnvSource = Partial<Record<GoogleCalendarEnvName, string | undefined>>;

export type GoogleCalendarConfig = {
  clientId: string;
  clientSecret: string;
  tokenEncryptionKey: Buffer;
};

export class InvalidGoogleCalendarConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidGoogleCalendarConfigError";
  }
}

export function readGoogleCalendarConfig(source: EnvSource): GoogleCalendarConfig | null {
  const values = GOOGLE_CALENDAR_ENV_NAMES.map((name) => source[name]?.trim() ?? "");
  const missing = GOOGLE_CALENDAR_ENV_NAMES.filter((_, index) => !values[index]);
  if (missing.length === GOOGLE_CALENDAR_ENV_NAMES.length) return null;
  if (missing.length > 0) {
    throw new InvalidGoogleCalendarConfigError(`Google Calendar sync is partly configured; missing ${missing.join(", ")}`);
  }
  const [clientId, clientSecret, encodedKey] = values;
  if (!clientId.endsWith(GOOGLE_CLIENT_ID_SUFFIX)) {
    throw new InvalidGoogleCalendarConfigError(`GOOGLE_CLIENT_ID must end with ${GOOGLE_CLIENT_ID_SUFFIX}`);
  }
  return { clientId, clientSecret, tokenEncryptionKey: decodeEncryptionKey(encodedKey) };
}

function decodeEncryptionKey(encodedKey: string): Buffer {
  const key = BASE64_PATTERN.test(encodedKey) ? Buffer.from(encodedKey, "base64") : Buffer.alloc(0);
  if (key.length !== TOKEN_ENCRYPTION_KEY_BYTES) {
    throw new InvalidGoogleCalendarConfigError(
      `GOOGLE_TOKEN_ENCRYPTION_KEY must be ${TOKEN_ENCRYPTION_KEY_BYTES} bytes encoded as base64 (openssl rand -base64 32)`,
    );
  }
  return key;
}
