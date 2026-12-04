"use client";

import { Link, usePathname } from "@/i18n/navigation";
import type { AppPathname } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/** Header link with active state (section match, e.g. /features/* highlights "Features"). */
export function NavLink({ href, children, className, onNavigate }: { href: AppPathname; children: React.ReactNode; className?: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  return (
    <Link
      href={href as never}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn("relative whitespace-nowrap rounded-full px-2.5 py-2 text-[0.875rem] font-medium xl:px-3.5 xl:text-[0.9375rem] text-muted transition-colors hover:text-ink aria-[current=page]:text-navy", className)}
    >
      {children}
      {active && <span aria-hidden className="absolute inset-x-3.5 -bottom-0.5 h-0.5 rounded-full bg-teal" />}
    </Link>
  );
}
