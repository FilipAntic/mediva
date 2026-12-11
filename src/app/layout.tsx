import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { MarkGlyph } from "@/components/brand/mark-glyph";
import { SplashHider } from "@/components/pwa/splash-hider";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import { SPLASH_BACKGROUND, SPLASH_LOGO_CSS_PX, startupImages } from "@/lib/pwa/splash";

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
    // The page runs under the status bar (full screen, like the launch image); the navy strip below keeps the
    // white status bar text readable.
    statusBarStyle: "black-translucent",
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
 * Runs before the first paint: marks an installed app (iOS also reports it through navigator.standalone) and
 * skips the HTML splash after the first load of the session.
 */
const BOOT_SCRIPT = `try{var d=document.documentElement;if(navigator.standalone||matchMedia("(display-mode: standalone)").matches)d.classList.add("pwa");if(sessionStorage.getItem("mediva-splash-seen"))d.classList.add("splash-seen")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sr-Latn" className={`${geistSans.variable} ${geistMono.variable} h-full`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full font-sans">
        <div id="app-splash" aria-hidden="true">
          <MarkGlyph size={SPLASH_LOGO_CSS_PX} />
          <span className="app-splash-loader" />
        </div>
        <div className="safe-area-top" aria-hidden="true" />
        {children}
        <SplashHider />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
