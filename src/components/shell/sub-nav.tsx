"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function SubNav({ items, label = "Podešavanja" }: { items: { href: string; label: string; exact?: boolean }[]; label?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="mb-6 print:hidden flex gap-1 overflow-x-auto border-b border-slate-200">
      {items.map((i) => {
        const active = i.exact ? pathname === i.href || pathname === `${i.href}/edit` : pathname.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium",
              active ? "border-teal-700 text-teal-800" : "border-transparent text-slate-500 hover:text-slate-800",
            )}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
