import { parseIndexNowKey } from "@/lib/indexnow";

/** The IndexNow key file (`keyLocation` in scripts/indexnow.mjs). Not found while INDEXNOW_KEY is unset. */
export const dynamic = "force-static";

export function GET(): Response {
  const key = parseIndexNowKey(process.env.INDEXNOW_KEY);
  if (!key) return new Response("Not found", { status: 404 });
  return new Response(key, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
