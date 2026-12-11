import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getContextResolution } from "@/server/auth/session";
import { env } from "@/server/env";
import {
  CONNECT_STATE_COOKIE,
  CONNECT_STATE_COOKIE_PATH,
  CONNECT_STATE_MAX_AGE_SECONDS,
  connectStateCookieValue,
  GOOGLE_CALLBACK_PATH,
  googleConnectReturnUrl,
  outcomeForConnectError,
} from "@/server/google/connect-state";
import { buildAuthorizationUrl } from "@/server/google/oauth-client";
import { assertGoogleConnectAllowed } from "@/server/services/google-calendar";

const NONCE_BYTES = 32;

/** "Poveži Google Kalendar": checks the doctor may connect, then sends them to Google's sign-in. */
export async function GET() {
  const resolution = await getContextResolution();
  if (resolution.kind !== "ok") return NextResponse.redirect(`${env.appUrl}/login`);
  const config = env.googleCalendar;
  if (!config) return NextResponse.redirect(googleConnectReturnUrl(env.appUrl, "unavailable"));
  try {
    await assertGoogleConnectAllowed(resolution.ctx);
  } catch (error) {
    return NextResponse.redirect(googleConnectReturnUrl(env.appUrl, outcomeForConnectError(error)));
  }
  const nonce = randomBytes(NONCE_BYTES).toString("base64url");
  const response = NextResponse.redirect(buildAuthorizationUrl(config.clientId, `${env.appUrl}${GOOGLE_CALLBACK_PATH}`, nonce));
  response.cookies.set(CONNECT_STATE_COOKIE, connectStateCookieValue(nonce, resolution.ctx.tenantId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Lax: the cookie is still sent when Google redirects the browser back (a top-level GET).
    sameSite: "lax",
    path: CONNECT_STATE_COOKIE_PATH,
    maxAge: CONNECT_STATE_MAX_AGE_SECONDS,
  });
  return response;
}
