import type { MetadataRoute } from "next";
import { SPLASH_BACKGROUND } from "@/lib/pwa/splash";

/** Installs Mediva as an app (home screen icon, own window without browser bars). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mediva",
    short_name: "Mediva",
    description: "Softver za ordinacije i laboratorije",
    lang: "sr-Latn",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: SPLASH_BACKGROUND,
    theme_color: SPLASH_BACKGROUND,
    icons: [
      { src: "/pwa/icon/192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon/512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
