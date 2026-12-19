"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookOpen, CalendarDays, FileText, FlaskConical, NotebookText, LayoutDashboard, ListChecks, Settings, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = { dashboard: LayoutDashboard, calendar: CalendarDays, patients: Users, followUp: ListChecks, business: BarChart3, settings: Settings, lab: FlaskConical, catalog: BookOpen, book: NotebookText, forms: FileText };

/** `tag` marks a section the clinic's plan doesn't include (e.g. "Pro"); it stays reachable to show what it offers. */
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: number; badgeTone?: "red" | "slate"; tag?: string };

export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Glavna navigacija" className="space-y-1">
      {items.map((item) => {
        const active = item.href === "/" ? pathname === "/" : (pathname.startsWith(item.href) && !(item.href === "/lab" && (pathname.startsWith("/lab/catalog") || pathname.startsWith("/lab/book") || pathname.startsWith("/lab/overview")))) || (item.href === "/calendar" && pathname.startsWith("/appointments"));
        const Icon = ICONS[item.icon];
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-teal-50 text-teal-800" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            <Icon className="size-4" aria-hidden />
            <span className="flex-1">{item.label}</span>
            {item.tag && <span className="rounded-full bg-teal-50 px-1.5 text-[0.6875rem] font-semibold text-teal-800 ring-1 ring-teal-200">{item.tag}</span>}
            {item.badge ? (
              <span className={cn("rounded-full px-1.5 text-xs font-semibold tabular-nums", item.badgeTone === "red" ? "bg-red-100 text-red-700" : "bg-slate-200 text-slate-700")}>
                {item.badge}
                <span className="sr-only"> otvorenih zadataka</span>
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
