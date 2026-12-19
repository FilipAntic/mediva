import Link from "next/link";
import { Bell, CircleUser, Gift, LogOut, Menu, Search, ShieldAlert } from "lucide-react";
import { formatTime } from "@/lib/dates";
import { endSupportAction } from "./support-actions";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { NavLinks, type NavItem } from "@/components/shell/nav-links";
import { logoutAction } from "../(auth)/actions";
import { countOpenTasks, unreadNotificationCount } from "@/server/services/followup/tasks";
import { listActiveLocations } from "@/server/services/locations";
import { Suspense } from "react";
import { LocationSwitcher } from "@/components/shell/location-switcher";
import { DropdownMenu } from "@/components/shell/dropdown-menu";
import { switchLocationAction } from "./location-actions";
import { LogoMark } from "@/components/brand/logo-mark";
import { getMemberNews } from "@/server/services/news";
import { findClinicLogoId } from "@/server/services/site/site-photos";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireTenantContext();
  const isPlatformAdmin = ctx.isPlatformAdmin;
  const locations = ctx.locationCount > 1 ? await listActiveLocations(ctx) : [];
  const clinicCount = ctx.clinicCount;

  const isLab = ctx.vertical === "laboratory";
  const items: NavItem[] = isLab ? [] : [{ href: "/", label: t.nav.dashboard, icon: "dashboard" }];
  if (can(ctx, "lab.read")) items.push({ href: "/lab/overview", label: "Pregled", icon: "dashboard" });
  if (can(ctx, "lab.read")) items.push({ href: "/lab", label: "Protokoli", icon: "lab" });
  if (!isLab && can(ctx, "appointments.read")) items.push({ href: "/calendar", label: t.nav.calendar, icon: "calendar" });
  if (can(ctx, "patients.read")) items.push({ href: "/patients", label: t.nav.patients, icon: "patients" });
  if (can(ctx, "lab.read") && can(ctx, "patients.read")) items.push({ href: "/lab/book", label: "Izveštaji", icon: "book" });
  if (can(ctx, "lab.read")) items.push({ href: "/lab/catalog", label: "Analize i šifarnici", icon: "catalog" });
  const [taskCounts, unread, clinicLogoId, news] = await Promise.all([countOpenTasks(ctx), unreadNotificationCount(ctx), findClinicLogoId(ctx), getMemberNews(ctx)]);
  if (can(ctx, "followup.read")) {
    items.push({
      href: "/follow-up", label: t.nav.followUp, icon: "followUp", badge: taskCounts.open, badgeTone: taskCounts.overdue > 0 ? "red" : "slate",
      tag: ctx.lockedModules.has("followup") ? "Pro" : undefined,
    });
  }
  if (can(ctx, "reports.read") || can(ctx, "expenses.read") || ctx.lockedModules.has("business")) {
    const reports = can(ctx, "reports.read") || ctx.lockedModules.has("business");
    items.push({ href: reports ? "/business" : "/business/expenses", label: "Poslovanje", icon: "business", tag: ctx.lockedModules.has("business") ? "Pro" : undefined });
  }
  if (!isLab) items.push({ href: "/forms", label: t.nav.forms, icon: "forms" });
  if (["clinic.settings.manage", "staff.manage", "schedule.configure", "catalog.configure", "audit.read"].some((p) => can(ctx, p as never))) {
    items.push({ href: "/settings", label: t.nav.settings, icon: "settings" });
  }

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-4">
      <Link href="/" className="flex items-center gap-2.5 px-2">
        <LogoMark />
        <span className="leading-tight">
          <span className="block text-sm font-semibold text-slate-900">{t.app.name}</span>
          <span className="block max-w-[10rem] truncate text-xs text-slate-500">{ctx.tenantName}</span>
        </span>
      </Link>
      {clinicLogoId && (
        <div className="flex h-14 items-center justify-center rounded-lg border border-slate-100 bg-white px-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- private, session-checked route; next/image would proxy it */}
          <img src={`/clinic-logo/${clinicLogoId}`} alt={`Logo: ${ctx.tenantName}`} className="max-h-10 max-w-full object-contain" />
        </div>
      )}
      {locations.length > 1 && (
        <LocationSwitcher locations={locations.map((l) => ({ id: l.id, name: l.name }))} current={ctx.locationId} action={switchLocationAction} />
      )}
      <div data-tour="menu"><NavLinks items={items} /></div>
      <div className="mt-auto space-y-1 border-t border-slate-200 pt-4">
        <div className="px-3 pb-2">
          <p className="truncate text-sm font-medium text-slate-900">{ctx.userName}</p>
        </div>
        {!ctx.support && (
          <Link href="/account" data-tour="account" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
            <CircleUser className="size-4" aria-hidden />
            {t.nav.account}
          </Link>
        )}
        {isPlatformAdmin && (
          <Link href="/platform" className="block rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">Panel platforme</Link>
        )}
        {clinicCount > 1 && (
          <Link href="/select-clinic" className="block rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
            {t.nav.switchClinic}
          </Link>
        )}
        <form action={logoutAction}>
          <button type="submit" className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
            <LogOut className="size-4" aria-hidden />
            {t.nav.logout}
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden print:!hidden w-60 shrink-0 border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:block lg:h-screen">{sidebar}</aside>
      <div className="min-w-0 flex-1">
        <header className="print:hidden sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-8">
          <Suspense>
            <DropdownMenu
              className="relative lg:hidden"
              summaryLabel="Meni"
              summaryClassName="flex size-9 cursor-pointer list-none items-center justify-center rounded-lg hover:bg-slate-100"
              summary={<span data-tour="menu"><Menu className="size-5" aria-hidden /></span>}
              panelClassName="absolute left-0 top-11 w-64 rounded-xl border border-slate-200 bg-white shadow-lg"
            >
              {sidebar}
            </DropdownMenu>
          </Suspense>
          {can(ctx, "patients.read") && (
            <form action="/patients" role="search" data-tour="search" className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <input
                type="search"
                name="q"
                aria-label="Pretraga pacijenata"
                placeholder={t.nav.search}
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </form>
          )}
          {news.items.length > 0 && (
            <Link href="/news" className="relative ml-auto flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100" aria-label={`Novosti${news.unreadCount ? `, ${news.unreadCount} nepročitanih` : ""}`}>
              <Gift className="size-5" aria-hidden />
              {news.unreadCount > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-teal-700 px-1.5 text-[10px] font-bold text-white">{news.unreadCount}</span>}
            </Link>
          )}
          <Link href="/notifications" className={cn("relative flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100", news.items.length === 0 && "ml-auto")} aria-label={`Obaveštenja${unread ? `, ${unread} nepročitanih` : ""}`}>
            <Bell className="size-5" aria-hidden />
            {unread > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{unread}</span>}
          </Link>
        </header>
        {ctx.support && (
          <div role="status" className="print:hidden flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-950 lg:px-8">
            <ShieldAlert className="size-4 shrink-0" aria-hidden />
            <span className="flex-1">
              <strong>Režim podrške Medive</strong> u ordinaciji {ctx.tenantName}, do {formatTime(ctx.support.expiresAt, ctx.timezone)}.{ctx.support.reason ? ` Razlog: ${ctx.support.reason}` : ""}
            </span>
            <form action={endSupportAction.bind(null, ctx.tenantId)}>
              <button type="submit" className="h-8 rounded-lg border border-amber-400 bg-white px-3 font-medium hover:bg-amber-100">Završi podršku</button>
            </form>
          </div>
        )}
        <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
