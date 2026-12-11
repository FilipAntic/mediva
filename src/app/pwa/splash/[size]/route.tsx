import { ImageResponse } from "next/og";
import { MarkGlyph } from "@/components/brand/mark-glyph";
import { SPLASH_BACKGROUND, SPLASH_LOGO_CSS_PX, parseStartupSize } from "@/lib/pwa/splash";

/** Generated once per size, then cached: the drawing only changes with a new deployment. */
const CACHE = "public, max-age=31536000, immutable";

/**
 * iPhone launch screen ("1179x2556"): navy background and the Mediva mark centred, at the same CSS size as the
 * HTML splash (#app-splash), so the switch from this image to the app does not move the logo.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const size = parseStartupSize((await params).size);
  if (!size) return new Response("Not found", { status: 404 });
  const logo = SPLASH_LOGO_CSS_PX * size.pixelRatio;
  const image = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: SPLASH_BACKGROUND }}>
        <MarkGlyph size={logo} />
      </div>
    ),
    { width: size.width, height: size.height },
  );
  image.headers.set("cache-control", CACHE);
  return image;
}
