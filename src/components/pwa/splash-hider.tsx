"use client";

import { useEffect } from "react";

const FADE_MS = 300;
const SEEN_KEY = "mediva-splash-seen";

/**
 * Fades out the HTML splash (#app-splash) once the app has rendered and is interactive, then removes it from the
 * page. Shown only on the first load of a session (the inline script in the layout skips it afterwards).
 */
export function SplashHider() {
  useEffect(() => {
    const splash = document.getElementById("app-splash");
    if (!splash) return;
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      // Private mode without storage: the splash simply shows again on the next full load.
    }
    const frame = requestAnimationFrame(() => splash.classList.add("is-hidden"));
    const timer = window.setTimeout(() => splash.remove(), FADE_MS + 50);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, []);
  return null;
}
