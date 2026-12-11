"use client";

import { useEffect } from "react";

/** Registers /sw.js (offline page only, no data caching). Production only: in development it would cache HMR. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      console.warn("[pwa] service worker registration failed");
    });
  }, []);
  return null;
}
