import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getActionContext } from "@/server/auth/session";
import { getDocumentUrl } from "@/server/services/documents";
import { supabaseStorage } from "@/server/storage/supabase-storage";
import { AppError } from "@/server/errors";

/**
 * Authorized document access: checks permission + tenant, writes an audit entry, then redirects
 * to a 60-second signed URL of the private object. Never cached.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new NextResponse("Not found", { status: 404 });
  try {
    const ctx = await getActionContext();
    const url = await getDocumentUrl(ctx, id, supabaseStorage, request.nextUrl.searchParams.get("download") === "1");
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    if (e instanceof AppError) {
      const status = e.code === "UNAUTHENTICATED" ? 401 : e.code === "FORBIDDEN" ? 403 : 404;
      return new NextResponse(e.message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
    console.error("[documents] access failed", { name: (e as Error)?.name });
    return new NextResponse("Greška", { status: 500 });
  }
}
