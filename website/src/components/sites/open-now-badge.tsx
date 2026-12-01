"use client";

import { useEffect, useState } from "react";
import { describeOpenStatus, type OpenStatus } from "@/lib/open-now";
import type { PublicSite } from "@/server/sites-api";

const REFRESH_MS = 60_000;

/** Live "Otvoreno sada · do 19:00". Rendered after mount, so the cached page never shows a stale status. */
export function OpenNowBadge({ hours, className = "" }: { hours: PublicSite["openingHours"]; className?: string }) {
  const [status, setStatus] = useState<OpenStatus | null>(null);
  useEffect(() => {
    if (!hours) return;
    const update = () => setStatus(describeOpenStatus(hours.weekly, hours.timezone, new Date()));
    update();
    const timer = setInterval(update, REFRESH_MS);
    return () => clearInterval(timer);
  }, [hours]);
  if (!status) return null;
  return (
    <span className={`site-rise inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold ${className}`}>
      <span className="relative flex size-2.5" aria-hidden>
        {status.isOpen && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" />}
        <span className={`relative inline-flex size-2.5 rounded-full ${status.isOpen ? "bg-emerald-500" : "bg-amber-500"}`} />
      </span>
      {status.label}
    </span>
  );
}
