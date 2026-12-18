import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "@/components/brand/logo-mark";
import { LogOut, ShieldCheck } from "lucide-react";
import { requirePlatformAdmin } from "@/server/auth/session";
import { prisma } from "@/server/db/client";
import { env } from "@/server/env";
import { logoutAction } from "../(auth)/actions";

export const metadata: Metadata = { title: { template: "%s · Mediva Platforma", default: "Mediva Platforma" }, robots: { index: false } };

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const p = await requirePlatformAdmin({ allowAal1: true });
  const clinics = await prisma.membership.count({ where: { userId: p.userId, status: "active", tenant: { status: "active" } } });
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-900 text-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 lg:px-8">
          <Link href="/platform" className="flex items-center gap-2.5">
            <LogoMark onDark />
            <span className="text-sm font-semibold">Mediva <span className="font-normal text-slate-300">Platforma</span></span>
          </Link>
          <span className="hidden items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300 sm:flex">
            <ShieldCheck className="size-3.5" aria-hidden /> Bez pristupa podacima pacijenata
          </span>
          <div className="ml-auto flex items-center gap-3 text-sm">
            {clinics > 0 && <Link href="/" className="text-slate-300 hover:text-white">Moja ordinacija</Link>}
            {env.platformPasskeysEnabled && <Link href="/platform/security" className="text-slate-300 hover:text-white">Bezbednost</Link>}
            <span className="hidden text-slate-300 sm:inline">{p.userName}</span>
            <form action={logoutAction}>
              <button type="submit" className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white">
                <LogOut className="size-4" aria-hidden /> Odjava
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}
