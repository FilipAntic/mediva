import { getContextResolution } from "@/server/auth/session";
import { exportProtocolBookCsv } from "@/server/services/lab/book";
import { AppError } from "@/server/errors";

export async function GET(request: Request) {
  const r = await getContextResolution();
  if (r.kind !== "ok") return new Response("Unauthorized", { status: 401 });
  const url = new URL(request.url);
  try {
    const { body, filename } = await exportProtocolBookCsv(r.ctx, {
      from: url.searchParams.get("from"), to: url.searchParams.get("to"), location: url.searchParams.get("location") ?? "all",
    });
    return new Response(body, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" },
    });
  } catch (e) {
    if (e instanceof AppError) return new Response(e.message, { status: e.code === "FORBIDDEN" ? 403 : 400 });
    throw e;
  }
}
