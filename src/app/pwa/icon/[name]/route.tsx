import { ImageResponse } from "next/og";
import { MarkGlyph } from "@/components/brand/mark-glyph";
import { SPLASH_BACKGROUND } from "@/lib/pwa/splash";

const CACHE = "public, max-age=31536000, immutable";

/**
 * App icons for the web app manifest: "192.png", "512.png" and "maskable-512.png". A maskable icon keeps the mark
 * inside the central safe zone (Android crops it into a circle or squircle).
 */
const ICONS: Record<string, { size: number; markShare: number }> = {
  "192.png": { size: 192, markShare: 1 },
  "512.png": { size: 512, markShare: 1 },
  "maskable-512.png": { size: 512, markShare: 0.7 },
};

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const icon = ICONS[(await params).name];
  if (!icon) return new Response("Not found", { status: 404 });
  const image = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: SPLASH_BACKGROUND }}>
        <MarkGlyph size={Math.round(icon.size * icon.markShare)} />
      </div>
    ),
    { width: icon.size, height: icon.size },
  );
  image.headers.set("cache-control", CACHE);
  return image;
}
