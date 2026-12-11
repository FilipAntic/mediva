"use client";

import { useEffect } from "react";

const FADE_MS = 300;
const SEEN_KEY = "mediva-splash-seen";

/**
 * Fades out the HTML splash (#app-splash) once the app has rendered and is interactive, then hides it. The element
 * stays in the page: it belongs to React's tree (root layout), and removing it by hand broke the next client-side
 * navigation ("This page couldn't load" / 404 until a reload). Shown only on the first load of a session.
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
    const timer = window.setTimeout(() => splash.classList.add("is-gone"), FADE_MS + 50);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, []);
  return null;
}
