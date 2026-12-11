import type { NextConfig } from "next";

// Security headers applied to every response.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
  // HSTS only in production: in development it would force HTTPS on localhost.
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  // Cache Components is intentionally OFF: every screen is authenticated, tenant-scoped
  // and contains health data, so nothing is prerendered or cached across requests.
  poweredByHeader: false,
  // Allow opening the dev server via 127.0.0.1 as well as localhost (dev only).
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    // Dictation audio is posted to a Server Action (max ~4 MB, below Vercel's 4.5 MB request limit).
    serverActions: { bodySizeLimit: "4.4mb" },
  },
  serverExternalPackages: ["@prisma/client", ".prisma/client"],
  // The laboratory result PDF reads its font from disk; make sure deployments include it.
  outputFileTracingIncludes: { "/lab/**": ["./src/server/lab-fonts/**/*"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The service worker must never be served from a cache, or phones keep an old version.
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
