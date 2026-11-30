import { NextResponse, type NextRequest } from "next/server";
import { getPublishedSite } from "@/server/services/site/site";
import { isBearerAuthorized } from "@/server/api-auth";

/**
 * A published clinic site's public data, for the website app (server-to-server, "Bearer $SITES_API_SECRET").
 * Unknown, unpublished, hidden or no-longer-entitled sites are all a plain 404.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  if (!isBearerAuthorized(request.headers.get("authorization"), process.env.SITES_API_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { slug } = await params;
  const site = await getPublishedSite(slug.toLowerCase());
  if (!site) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(site, { headers: { "cache-control": "no-store" } });
}
