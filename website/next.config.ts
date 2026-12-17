import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// The public website never handles patient data; it is still locked down by default.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // The voice demo only simulates audio; the microphone is never requested.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The repository also contains the clinic app (its own lockfile at the root); this app's root is this folder.
  turbopack: { root: __dirname },
  allowedDevOrigins: ["127.0.0.1"],
  images: { formats: ["image/avif", "image/webp"] },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // The early-access form was retired once self-registration opened (2026-12-18); old links go to sign-up.
  async redirects() {
    const signupUrl = process.env.NEXT_PUBLIC_SIGNUP_URL;
    return [
      { source: "/sr/rani-pristup", destination: signupUrl || "/sr/kontakt", permanent: true },
      { source: "/en/early-access", destination: signupUrl || "/en/contact", permanent: true },
    ];
  },
};

export default withNextIntl(nextConfig);
