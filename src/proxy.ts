import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_COOKIE_OPTIONS } from "@/lib/supabase-cookie";
import { buildContentSecurityPolicy, createCspNonce, NONCE_HEADER } from "@/lib/content-security-policy";

// /api/cron/ authenticates itself with CRON_SECRET (no user session).
// /podsetnik/ is opened by patients from a WhatsApp reminder; its unguessable code is the only key.
// PWA files must load without a session: the phone fetches them when the app is installed or started.
const PUBLIC_PATHS = ["/login", "/signup", "/auth/", "/api/cron/", "/api/public/", "/podsetnik/", "/apple-icon", "/manifest.webmanifest", "/pwa/", "/sw.js", "/offline.html"];

/**
 * Refreshes the Supabase session cookie on every request and redirects anonymous users to /login.
 * This is a convenience layer only — authorization is enforced again on the server for every
 * page, action and query (see src/server/auth/session.ts).
 */
export async function proxy(request: NextRequest) {
  const nonce = createCspNonce();
  const contentSecurityPolicy = buildContentSecurityPolicy({
    nonce,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    isDevelopment: process.env.NODE_ENV === "development",
  });
  // Next.js reads the nonce from the request's CSP header and adds it to its own scripts; the root layout reads
  // NONCE_HEADER for ours. Rebuilt on every call so refreshed session cookies are forwarded as well.
  const forwardRequest = () => {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set(NONCE_HEADER, nonce);
    requestHeaders.set("Content-Security-Policy", contentSecurityPolicy);
    return NextResponse.next({ request: { headers: requestHeaders } });
  };
  let response = forwardRequest();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: SUPABASE_COOKIE_OPTIONS,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = forwardRequest();
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
          for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p));

  if (!data?.claims && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = path === "/" ? "" : `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  // Health data: never let browsers or CDNs cache authenticated pages.
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Content-Security-Policy", contentSecurityPolicy);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
