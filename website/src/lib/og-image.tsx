import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

/** Share image: tagline and a line under it. Copy without diacritics: the default OG font renders plain Latin reliably. */
export function renderOgImage({ tagline, sub }: { tagline: string; sub: string }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#153B53", color: "#FFFFFF" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 64, height: 64, borderRadius: 18, background: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", color: "#153B53", fontSize: 40, fontWeight: 800 }}>M</div>
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: 8 }}>Mediva</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, maxWidth: 980 }}>{tagline}</div>
          <div style={{ fontSize: 34, color: "#A9C3CE" }}>{sub}</div>
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          {[0, 1, 2].map((i) => <div key={i} style={{ width: i === 0 ? 120 : 40, height: 10, borderRadius: 5, background: i === 0 ? "#38A69A" : "#2A5F7E" }} />)}
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
