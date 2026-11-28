import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "MEDORA";

// Copy without diacritics on purpose: the default OG font renders plain Latin reliably.
const COPY = {
  sr: { tagline: "Zdravstvo, pametno povezano.", sub: "Softver za stomatoloske ordinacije" },
  en: { tagline: "Healthcare, connected intelligently.", sub: "Dental practice management software" },
};

export default async function OgImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const c = COPY[locale === "en" ? "en" : "sr"];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#153B53", color: "#FFFFFF" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 64, height: 64, borderRadius: 18, background: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", color: "#153B53", fontSize: 40, fontWeight: 800 }}>M</div>
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: 8 }}>MEDORA</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, maxWidth: 980 }}>{c.tagline}</div>
          <div style={{ fontSize: 34, color: "#A9C3CE" }}>{c.sub}</div>
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          {[0, 1, 2].map((i) => <div key={i} style={{ width: i === 0 ? 120 : 40, height: 10, borderRadius: 5, background: i === 0 ? "#38A69A" : "#2A5F7E" }} />)}
        </div>
      </div>
    ),
    size,
  );
}
