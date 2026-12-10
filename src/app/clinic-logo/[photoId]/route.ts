import { NextResponse } from "next/server";
import { z } from "zod";
import { getActionContext } from "@/server/auth/session";
import { readClinicLogo } from "@/server/services/site/site-photos";
import { sitePhotoStorage } from "@/server/storage/supabase-storage";
import { AppError } from "@/server/errors";

/** A replaced logo gets a new id, so one photo's bytes never change: the browser may keep them for a day. */
const LOGO_CACHE = "private, max-age=86400, immutable";

/** The clinic's logo for the app's menu. Members of the clinic only (session checked), never cached by shared caches. */
export async function GET(_request: Request, { params }: { params: Promise<{ photoId: string }> }) {
  const { photoId } = await params;
  if (!z.uuid().safeParse(photoId).success) return new NextResponse("Not found", { status: 404 });
  try {
    const ctx = await getActionContext();
    const logo = await readClinicLogo(ctx, photoId, sitePhotoStorage);
    if (!logo) return new NextResponse("Not found", { status: 404 });
    return new NextResponse(Buffer.from(logo.bytes), { headers: { "content-type": logo.mimeType, "cache-control": LOGO_CACHE } });
  } catch (e) {
    if (e instanceof AppError) return new NextResponse(null, { status: e.code === "UNAUTHENTICATED" ? 401 : 404 });
    console.error("[clinic-logo] read failed", { name: (e as Error)?.name });
    return new NextResponse(null, { status: 500 });
  }
}
