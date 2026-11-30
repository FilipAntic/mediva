import { NextResponse, type NextRequest } from "next/server";
import { readPublicSitePhoto } from "@/server/services/site/site-photos";
import { sitePhotoStorage } from "@/server/storage/supabase-storage";
import { isBearerAuthorized } from "@/server/api-auth";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The bytes of one photo of a published clinic site, for the website app (which caches it). Server-to-server only. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string; photoId: string }> }) {
  if (!isBearerAuthorized(request.headers.get("authorization"), process.env.SITES_API_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { slug, photoId } = await params;
  if (!UUID_RE.test(photoId)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const photo = await readPublicSitePhoto(slug.toLowerCase(), photoId, sitePhotoStorage);
  if (!photo) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return new NextResponse(Buffer.from(photo.bytes), { headers: { "content-type": photo.mimeType, "cache-control": "no-store" } });
}
