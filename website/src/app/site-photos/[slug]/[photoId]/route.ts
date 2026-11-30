import { NextResponse, type NextRequest } from "next/server";

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** A photo id never changes content, so the CDN may keep it; a day keeps deleted photos from lingering long. */
const PHOTO_CACHE = "public, max-age=86400, s-maxage=86400, stale-while-revalidate=3600";

/**
 * A clinic-site photo. Fetched once from the clinic app (server-to-server, private bucket) and cached by the CDN,
 * so visitors never reach the app or the storage bucket.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ slug: string; photoId: string }> }) {
  const { slug, photoId } = await params;
  const url = process.env.SITES_API_URL?.replace(/\/$/, "");
  const secret = process.env.SITES_API_SECRET;
  if (!SLUG_RE.test(slug) || !UUID_RE.test(photoId) || !url || !secret) return new NextResponse(null, { status: 404 });
  const res = await fetch(`${url}/${slug}/photos/${photoId}`, { headers: { authorization: `Bearer ${secret}` }, cache: "no-store" });
  if (!res.ok) return new NextResponse(null, { status: 404, headers: { "cache-control": "public, max-age=60" } });
  const type = res.headers.get("content-type") ?? "";
  if (!/^image\/(jpeg|png|webp)$/.test(type)) return new NextResponse(null, { status: 404 });
  return new NextResponse(res.body, { headers: { "content-type": type, "cache-control": PHOTO_CACHE, "x-content-type-options": "nosniff" } });
}
