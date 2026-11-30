import { NextResponse, type NextRequest } from "next/server";
import { createLead } from "@/server/services/leads";
import { AppError } from "@/server/errors";
import { isBearerAuthorized } from "@/server/api-auth";

/**
 * Receives website form submissions. Server-to-server only: the website's server action sends
 * "Authorization: Bearer $LEADS_API_SECRET". Browsers never call this endpoint (no CORS headers are sent).
 */
function authorized(request: NextRequest) {
  return isBearerAuthorized(request.headers.get("authorization"), process.env.LEADS_API_SECRET);
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 16_000) return NextResponse.json({ error: "too_large" }, { status: 413 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  try {
    const { id, duplicate } = await createLead(body);
    return NextResponse.json({ id, duplicate }, { status: duplicate ? 200 : 201 });
  } catch (e) {
    if (e instanceof AppError && e.message === "RATE_LIMITED") return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    if (e instanceof AppError && e.code === "VALIDATION") return NextResponse.json({ error: "validation", fields: Object.keys(e.fieldErrors ?? {}) }, { status: 400 });
    console.error("[leads] failed", { name: (e as Error).name });
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
