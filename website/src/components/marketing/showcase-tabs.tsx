"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Product showcase switcher: tabs on the left (title + practical value), the matching screen on the right.
 * Screens are server-rendered and passed in; only visibility toggles here (tiny client bundle).
 */
export function ShowcaseTabs({ label, items, screens }: {
  label: string;
  items: { key: string; tab: string; title: string; body: string }[];
  screens: React.ReactNode[];
}) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  function onKey(e: React.KeyboardEvent, i: number) {
    const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + items.length) % items.length;
    setActive(n);
    refs.current[n]?.focus();
  }
  return (
    <div className="grid gap-8 lg:grid-cols-[22rem_1fr] lg:items-start">
      <div role="tablist" aria-label={label} aria-orientation="vertical" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
        {items.map((it, i) => (
          <button key={it.key} ref={(el) => { refs.current[i] = el; }} type="button" role="tab" id={`sc-tab-${it.key}`} aria-selected={active === i} aria-controls={`sc-panel-${it.key}`}
            tabIndex={active === i ? 0 : -1} onClick={() => setActive(i)} onKeyDown={(e) => onKey(e, i)}
            className={cn("shrink-0 rounded-xl border px-4 py-3 text-left transition-colors lg:w-full", active === i ? "border-navy bg-white shadow-soft" : "border-transparent hover:bg-white/70")}>
            <span className={cn("block text-sm font-bold", active === i ? "text-navy" : "text-muted")}>{it.tab}</span>
            <span className={cn("mt-1 hidden text-sm leading-relaxed lg:block", active === i ? "text-ink" : "text-muted")}>
              {active === i ? <><span className="block font-semibold">{it.title}</span>{it.body}</> : it.title}
            </span>
          </button>
        ))}
      </div>
      {/* Fixed minimum height: switching between shorter and taller screens must not move the page. */}
      <div className="lg:min-h-[44rem]">
        {items.map((it, i) => (
          <div key={it.key} role="tabpanel" id={`sc-panel-${it.key}`} aria-labelledby={`sc-tab-${it.key}`} hidden={active !== i} className="animate-rise">
            {screens[i]}
            <p className="mt-4 text-[0.9375rem] leading-relaxed text-muted lg:hidden"><span className="block font-semibold text-ink">{it.title}</span>{it.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
