import type { GoogleCalendarConfig } from "./config";
import { type FetchFunction, GoogleApiError, readJson, sendGoogleRequest } from "./http";

/** Google's OAuth endpoints for signing a doctor in and keeping access. */
const AUTHORIZATION_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";
const HTTP_BAD_REQUEST = 400;

/** Lets Mediva create its own calendars and manage events in them, nothing else in the doctor's account. */
export const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
const REQUESTED_SCOPES = ["openid", "email", CALENDAR_SCOPE];

/**
 * Where to send the doctor to sign in. `access_type=offline` asks for a refresh token; `prompt=consent`
 * makes Google issue one again on every connect (otherwise a reconnect would get none).
 */
export function buildAuthorizationUrl(clientId: string, redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: REQUESTED_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `${AUTHORIZATION_URL}?${params.toString()}`;
}

/** The refresh token was revoked by the doctor, expired (testing mode: 7 days) or is otherwise dead. */
export class GoogleAuthRevokedError extends Error {
  constructor() {
    super("Google access was revoked or has expired; the doctor must connect again");
    this.name = "GoogleAuthRevokedError";
  }
}

export type ConnectTokens = {
  refreshToken: string;
  accessToken: string;
  /** What the doctor actually allowed: Google's consent screen lets them untick single permissions. */
  grantedScopes: string[];
};

type TokenResponse = { access_token?: string; refresh_token?: string; scope?: string };

export type GoogleOAuthClient = {
  /** Exchanges the code from Google's redirect for tokens. Requires a refresh token (offline access). */
  exchangeCode(code: string, redirectUri: string): Promise<ConnectTokens>;
  /** A fresh short-lived access token. Throws GoogleAuthRevokedError when the refresh token is dead. */
  refreshAccessToken(refreshToken: string): Promise<string>;
  /** Revokes access at Google. A token that is already invalid counts as revoked. */
  revokeToken(refreshToken: string): Promise<void>;
  /** E-mail of the signed-in Google account, to show "Povezano kao …". */
  getAccountEmail(accessToken: string): Promise<string>;
};

export function createGoogleOAuthClient(config: GoogleCalendarConfig, fetchFn: FetchFunction): GoogleOAuthClient {
  const clientCredentials = { client_id: config.clientId, client_secret: config.clientSecret };
  return {
    async exchangeCode(code, redirectUri) {
      const operation = "token exchange";
      const response = await sendGoogleRequest(fetchFn, {
        operation, url: TOKEN_URL, method: "POST",
        formBody: { ...clientCredentials, code, redirect_uri: redirectUri, grant_type: "authorization_code" },
      });
      const tokens = await readJson<TokenResponse>(operation, response);
      if (!tokens.refresh_token || !tokens.access_token) throw new GoogleApiError(operation, response.status, "missingToken");
      return {
        refreshToken: tokens.refresh_token,
        accessToken: tokens.access_token,
        grantedScopes: tokens.scope?.split(" ").filter(Boolean) ?? [],
      };
    },

    async refreshAccessToken(refreshToken) {
      const operation = "token refresh";
      const response = await sendGoogleRequest(fetchFn, {
        operation, url: TOKEN_URL, method: "POST",
        formBody: { ...clientCredentials, refresh_token: refreshToken, grant_type: "refresh_token" },
      });
      if (response.status === HTTP_BAD_REQUEST && (await isInvalidGrant(response))) throw new GoogleAuthRevokedError();
      const tokens = await readJson<TokenResponse>(operation, response);
      if (!tokens.access_token) throw new GoogleApiError(operation, response.status, "missingToken");
      return tokens.access_token;
    },

    async revokeToken(refreshToken) {
      const operation = "token revoke";
      const response = await sendGoogleRequest(fetchFn, { operation, url: REVOKE_URL, method: "POST", formBody: { token: refreshToken } });
      if (response.ok || response.status === HTTP_BAD_REQUEST) return; // 400: already invalid
      throw new GoogleApiError(operation, response.status, null);
    },

    async getAccountEmail(accessToken) {
      const operation = "account lookup";
      const response = await sendGoogleRequest(fetchFn, { operation, url: USERINFO_URL, method: "GET", accessToken });
      const info = await readJson<{ email?: string }>(operation, response);
      if (!info.email) throw new GoogleApiError(operation, response.status, "missingEmail");
      return info.email;
    },
  };
}

async function isInvalidGrant(response: Response): Promise<boolean> {
  try {
    const body = (await response.clone().json()) as { error?: string };
    return body.error === "invalid_grant";
  } catch {
    return false;
  }
}
