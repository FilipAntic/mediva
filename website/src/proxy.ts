import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { siteSlugFromHost } from "./lib/site-host";

const intl = createMiddleware(routing);

/**
 * Clinic sites: "<slug>.<SITES_ROOT_DOMAIN>/" and the preview path "/s/<slug>" are served by /sites/<slug>
 * (no locale prefix, no MEDORA chrome). Everything else is the marketing site with locale routing.
 */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Clinic-site photos are served by their own route on every host.
  if (pathname.startsWith("/site-photos/")) return NextResponse.next();
  const slug = siteSlugFromHost(request.headers.get("host"), process.env.SITES_ROOT_DOMAIN);
  if (slug) {
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? `/sites/${slug}` : pathname === "/cenovnik" ? `/sites/${slug}/cenovnik` : `/sites/${slug}/not-found`;
    return NextResponse.rewrite(url);
  }
  const preview = pathname.match(/^\/s\/([a-z0-9-]{3,30})(\/cenovnik)?\/?$/);
  if (preview) {
    const url = request.nextUrl.clone();
    url.pathname = `/sites/${preview[1]}${preview[2] ?? ""}`;
    return NextResponse.rewrite(url);
  }
  if (pathname.startsWith("/sites/")) return NextResponse.rewrite(new URL("/sites/not-found", request.url));
  return intl(request);
}

export const config = {
  // Everything except API routes, Next internals and files with an extension (sitemap.xml, robots.txt, images…).
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
