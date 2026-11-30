import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { siteCacheTag } from "@/server/sites-api";

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
const MIN_SECRET_LENGTH = 32;

function isAuthorized(header: string | null) {
  const secret = process.env.SITES_API_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) return false;
  const received = Buffer.from(header ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

/** Called by the clinic app after a site is published or hidden; the change must show immediately. */
export async function POST(request: NextRequest) {
  if (!isAuthorized(request.headers.get("authorization"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let slug: unknown;
  try {
    ({ slug } = await request.json());
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (typeof slug !== "string" || !SLUG_RE.test(slug)) return NextResponse.json({ error: "invalid_slug" }, { status: 400 });
  revalidateTag(siteCacheTag(slug), { expire: 0 });
  return NextResponse.json({ revalidated: slug });
}
