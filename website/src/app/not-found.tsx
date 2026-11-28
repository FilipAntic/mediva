import Link from "next/link";

// Requests outside any locale (rare: the proxy adds a locale prefix) — minimal standalone 404.
export default function GlobalNotFound() {
  return (
    <html lang="sr-Latn">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, color: "#18313F" }}>
        <div style={{ textAlign: "center" }}>
          <h1>404</h1>
          <p><Link href="/sr">MEDORA — početna</Link> · <Link href="/en">MEDORA — home</Link></p>
        </div>
      </body>
    </html>
  );
}
