import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import { MarkGlyph } from "@/components/brand/mark-glyph";
import { SplashHider } from "@/components/pwa/splash-hider";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import { SPLASH_BACKGROUND, SPLASH_LOGO_CSS_PX, startupImages } from "@/lib/pwa/splash";
import { NONCE_HEADER } from "@/lib/content-security-policy";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "Mediva", template: "%s · Mediva" },
  description: "Softver za privatne stomatološke ordinacije",
  robots: { index: false, follow: false },
  applicationName: "Mediva",
  appleWebApp: {
    capable: true,
    title: "Mediva",
    // A normal status bar above the app. ("black-translucent" put the page under it, and iOS 26 then drew a
    // white fade over the app's menu.)
    statusBarStyle: "default",
    startupImage: startupImages().map((image) => ({ url: `/pwa/splash/${image.size}`, media: image.media })),
  },
  // Next.js writes only the newer "mobile-web-app-capable"; older iOS shows launch images only with Apple's tag.
  other: { "apple-mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  themeColor: SPLASH_BACKGROUND,
  viewportFit: "cover",
};

/**
 * Runs before the first paint: marks an installed app (iOS also reports it through navigator.standalone), skips the
 * HTML splash after the first load of the session, and measures the status bar. The launch image fills the whole
 * screen while the page starts below the status bar, so the splash logo moves up by half the status bar height to
 * stay exactly where the launch image drew it.
 */
const BOOT_SCRIPT = `try{var d=document.documentElement;if(navigator.standalone||matchMedia("(display-mode: standalone)").matches){d.classList.add("pwa");d.style.setProperty("--splash-shift",Math.max(0,(screen.height-innerHeight)/2)+"px")}if(sessionStorage.getItem("mediva-splash-seen"))d.classList.add("splash-seen")}catch(e){}`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Reading the request also makes every page render per request, which a nonce requires (see src/proxy.ts).
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;
  return (
    // BOOT_SCRIPT adds classes to <html> before React starts, so this element (only this one) may differ from the server's.
    <html lang="sr-Latn" className={`${geistSans.variable} ${geistMono.variable} h-full`} suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full font-sans">
        <div id="app-splash" aria-hidden="true">
          <MarkGlyph size={SPLASH_LOGO_CSS_PX} />
          <span className="app-splash-loader" />
        </div>
        {children}
        <SplashHider />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
