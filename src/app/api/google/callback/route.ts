import { NextResponse, type NextRequest } from "next/server";
import type { TenantContext } from "@/server/auth/context";
import { getContextResolution } from "@/server/auth/session";
import { env } from "@/server/env";
import {
  CONNECT_STATE_COOKIE,
  CONNECT_STATE_COOKIE_PATH,
  GOOGLE_CALLBACK_PATH,
  googleConnectReturnUrl,
  isValidConnectState,
  outcomeForConnectError,
  type GoogleConnectOutcome,
} from "@/server/google/connect-state";
import { GoogleApiError } from "@/server/google/http";
import { createLiveGoogleCalendarDeps } from "@/server/google/live-deps";
import { completeGoogleConnect, type GoogleCalendarDeps } from "@/server/services/google-calendar";

/** Google sends the doctor back here after sign-in (or after they declined). */
export async function GET(request: NextRequest) {
  const resolution = await getContextResolution();
  if (resolution.kind !== "ok") return NextResponse.redirect(`${env.appUrl}/login`);
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const stateCookie = request.cookies.get(CONNECT_STATE_COOKIE)?.value;
  const config = env.googleCalendar;

  let outcome: GoogleConnectOutcome;
  if (params.get("error")) outcome = "denied";
  else if (!isValidConnectState(stateCookie, params.get("state"), resolution.ctx.tenantId) || !code) outcome = "invalid";
  else if (!config) outcome = "unavailable";
  else outcome = await completeConnect(resolution.ctx, createLiveGoogleCalendarDeps(config), code);

  const response = NextResponse.redirect(googleConnectReturnUrl(env.appUrl, outcome));
  response.cookies.delete({ name: CONNECT_STATE_COOKIE, path: CONNECT_STATE_COOKIE_PATH });
  return response;
}

async function completeConnect(ctx: TenantContext, deps: GoogleCalendarDeps, code: string): Promise<GoogleConnectOutcome> {
  try {
    await completeGoogleConnect(ctx, deps, { code, redirectUri: `${env.appUrl}${GOOGLE_CALLBACK_PATH}` });
    return "connected";
  } catch (error) {
    const outcome = outcomeForConnectError(error);
    // Error class and status only: Google's messages and tokens never reach the logs.
    if (outcome === "failed") console.error(`[google-calendar] connect failed: ${describeConnectError(error)} (tenant ${ctx.tenantId})`);
    return outcome;
  }
}

/**
 * One readable line for the logs (the dev log drops logged objects). Only the error class and, for Google,
 * operation, HTTP status and reason code: never tokens or Google's message text.
 */
function describeConnectError(error: unknown): string {
  if (error instanceof GoogleApiError) return `${error.name} ${error.operation} HTTP ${error.status} ${error.reason ?? ""}`.trim();
  return error instanceof Error ? error.name : "unknown error";
}
