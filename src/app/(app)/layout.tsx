import Link from "next/link";
import { Bell, LogOut, Menu, Search } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { t } from "@/i18n";
import { NavLinks, type NavItem } from "@/components/shell/nav-links";
import { logoutAction } from "../(auth)/actions";
import { countOpenTasks, unreadNotificationCount } from "@/server/services/followup/tasks";
import { listActiveLocations } from "@/server/services/locations";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { switchLocationAction } from "./location-actions";
import { LogoMark } from "@/components/brand/logo-mark";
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
  const [taskCounts, unread, clinicLogoId] = await Promise.all([countOpenTasks(ctx), unreadNotificationCount(ctx), findClinicLogoId(ctx)]);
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
        <form action={switchLocationAction} className="px-2">
          <label className="mb-1 block text-xs font-medium text-slate-500">
            Lokacija
          <AutoSubmitSelect name="locationId" defaultValue={ctx.locationId} className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm font-normal text-slate-900">
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </AutoSubmitSelect>
          </label>
          <noscript><button type="submit" className="mt-1 text-xs">Promeni</button></noscript>
        </form>
      )}
      <NavLinks items={items} />
      <div className="mt-auto space-y-1 border-t border-slate-200 pt-4">
        <div className="px-3 pb-2">
          <p className="truncate text-sm font-medium text-slate-900">{ctx.userName}</p>
        </div>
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
          <details className="relative lg:hidden">
            <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-lg hover:bg-slate-100" aria-label="Meni">
              <Menu className="size-5" aria-hidden />
            </summary>
            <div className="absolute left-0 top-11 w-64 rounded-xl border border-slate-200 bg-white shadow-lg">{sidebar}</div>
          </details>
          {can(ctx, "patients.read") && (
            <form action="/patients" role="search" className="relative w-full max-w-md">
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
          <Link href="/notifications" className="relative ml-auto flex size-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100" aria-label={`Obaveštenja${unread ? `, ${unread} nepročitanih` : ""}`}>
            <Bell className="size-5" aria-hidden />
            {unread > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{unread}</span>}
          </Link>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
