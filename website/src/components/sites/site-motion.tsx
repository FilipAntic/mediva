"use client";

import { useEffect, useState } from "react";

const REVEAL_MARGIN = "0px 0px -8% 0px";
const SCROLLED_AFTER_PX = 16;

/**
 * Reveals [data-reveal] elements as they scroll into view. Without JavaScript (or with reduced motion) everything is
 * simply visible: the hiding class is only added here.
 */
export function RevealOnScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const root = document.documentElement;
    root.classList.add("js-reveal");
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      }
    }, { rootMargin: REVEAL_MARGIN });
    document.querySelectorAll("[data-reveal]").forEach((el) => observer.observe(el));
    return () => { observer.disconnect(); root.classList.remove("js-reveal"); };
  }, []);
  return null;
}

/** A header (position given by the caller: sticky or fixed) that turns into frosted glass and slims down on scroll. */
export function GlassHeader({ className = "", children }: { className?: string; children: React.ReactNode }) {
  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    const update = () => setIsScrolled(window.scrollY > SCROLLED_AFTER_PX);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return <header data-scrolled={isScrolled} className={`site-header group top-0 z-40 ${className}`}>{children}</header>;
}
