"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * A <details> menu that closes like a menu should: after a link inside it is used, when the page changes,
 * on a click outside it and on Escape. Without JavaScript it still opens and closes by its summary.
 */
export function DropdownMenu({ summary, summaryClassName, summaryLabel, className, panelClassName, children }: {
  summary: React.ReactNode;
  summaryClassName: string;
  summaryLabel?: string;
  className?: string;
  panelClassName: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname, searchParams]);

  useEffect(() => {
    const close = () => {
      if (ref.current) ref.current.open = false;
    };
    const onPointerDown = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && ref.current?.open) {
        close();
        ref.current?.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <details
      ref={ref}
      className={className}
      onClick={(e) => {
        // A link was used: the menu has done its job, even if the page stays the same.
        if ((e.target as HTMLElement).closest("a")) e.currentTarget.open = false;
      }}
    >
      <summary className={summaryClassName} aria-label={summaryLabel}>{summary}</summary>
      <div className={panelClassName}>{children}</div>
    </details>
  );
}
