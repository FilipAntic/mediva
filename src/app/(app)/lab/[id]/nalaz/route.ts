import { NextResponse } from "next/server";
import { z } from "zod";
import { getActionContext } from "@/server/auth/session";
import { getLabResultPdf } from "@/server/services/lab/result";
import { sitePhotoStorage } from "@/server/storage/supabase-storage";
import { AppError } from "@/server/errors";

/** The result PDF of a completed protocol, for printing or saving. Lab staff only; never cached. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new NextResponse("Not found", { status: 404 });
  try {
    const ctx = await getActionContext();
    const pdf = await getLabResultPdf(ctx, id, sitePhotoStorage);
    return new NextResponse(Buffer.from(pdf.bytes), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `inline; filename="${pdf.filename}"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof AppError) {
      const status = e.code === "UNAUTHENTICATED" ? 401 : e.code === "FORBIDDEN" ? 403 : e.code === "CONFLICT" ? 409 : 404;
      return new NextResponse(e.code === "CONFLICT" ? e.message : null, { status });
    }
    console.error("[lab-result] render failed", { name: (e as Error)?.name });
    return new NextResponse(null, { status: 500 });
  }
}
