import { NextResponse, type NextRequest } from "next/server";
import { createSiteRequest } from "@/server/services/site/site";
import { isBearerAuthorized } from "@/server/api-auth";
import { AppError } from "@/server/errors";

const MAX_BODY_BYTES = 4_000;
const IP_HASH_RE = /^[a-f0-9]{16,64}$/;

/** "Zatražite termin" from a clinic site, forwarded by the website app's server (never called by browsers). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  if (!isBearerAuthorized(request.headers.get("authorization"), process.env.SITES_API_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });
  let body: { ipHash?: unknown } & Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const ipHash = typeof body.ipHash === "string" && IP_HASH_RE.test(body.ipHash) ? body.ipHash : null;
  const { slug } = await params;
  try {
    const { id } = await createSiteRequest(slug.toLowerCase(), body, { ipHash });
    return NextResponse.json({ id }, { status: 201 });
  } catch (e) {
    if (!(e instanceof AppError)) {
      console.error("[site-request] failed", { slug, name: (e as Error).name });
      return NextResponse.json({ error: "server_error" }, { status: 500 });
    }
    if (e.message === "RATE_LIMITED") return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    if (e.code === "VALIDATION") return NextResponse.json({ error: "validation", fields: Object.keys(e.fieldErrors ?? {}) }, { status: 400 });
    if (e.code === "NOT_FOUND") return NextResponse.json({ error: "not_found" }, { status: 404 });
    throw e;
  }
}
