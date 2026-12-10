import { ImageResponse } from "next/og";

/** Home-screen icon (iPhone "Add to Home Screen"): the Mediva mark on its navy tile, full bleed. */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#153B53" }}>
        <svg viewBox="0 0 32 32" width="180" height="180">
          <path d="M8.5 22.5V10.5L16 17.5L23.5 10.5V22.5" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="8.5" cy="10.5" r="2.1" fill="#38A69A" />
          <circle cx="23.5" cy="10.5" r="2.1" fill="#38A69A" />
          <circle cx="16" cy="17.5" r="2.1" fill="#5FC4B8" />
        </svg>
      </div>
    ),
    size,
  );
}
