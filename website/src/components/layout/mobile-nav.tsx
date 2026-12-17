"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Menu, X } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { LanguageSwitcher } from "./language-switcher";
import { NAV_ITEMS } from "./nav-items";
import { START_FREE_HREF } from "@/content/plans";

/**
 * Mobile menu as a native modal <dialog>: focus is trapped and restored by the browser, Esc closes it,
 * the page behind is inert. Closes on navigation.
 */
export function MobileNav({ loginUrl }: { loginUrl: string | null }) {
  const t = useTranslations("nav");
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Close when the route changes (link inside the dialog was followed).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="inline-flex size-10 items-center justify-center rounded-full text-ink hover:bg-clinical lg:hidden"
      >
        <Menu className="size-5" aria-hidden />
        <span className="sr-only">{t("openMenu")}</span>
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        aria-label={t("mainNav")}
        className="m-0 ml-auto h-dvh max-h-none w-full max-w-sm bg-white p-0 shadow-2xl backdrop:bg-navy-950/40 backdrop:backdrop-blur-sm open:animate-[slide-in_0.25s_ease-out] lg:hidden"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center justify-between border-b border-line px-5">
            <Link href="/" aria-label={t("home")}><Logo /></Link>
            <button type="button" onClick={() => setOpen(false)} className="inline-flex size-10 items-center justify-center rounded-full hover:bg-clinical">
              <X className="size-5" aria-hidden />
              <span className="sr-only">{t("closeMenu")}</span>
            </button>
          </div>
          <nav aria-label={t("mainNav")} className="flex-1 overflow-y-auto px-3 py-4">
            <ul className="space-y-1">
              {NAV_ITEMS.map((i) => (
                <li key={i.key}>
                  <Link href={i.href as never} className="block rounded-xl px-4 py-3 font-display text-lg font-semibold text-ink hover:bg-canvas">{t(i.key)}</Link>
                </li>
              ))}
              <li><Link href="/demo" className="block rounded-xl px-4 py-3 font-display text-lg font-semibold text-ink hover:bg-canvas">{t("demo")}</Link></li>
              <li><Link href="/resources" className="block rounded-xl px-4 py-3 font-display text-lg font-semibold text-ink hover:bg-canvas">{t("resources")}</Link></li>
            </ul>
          </nav>
          <div className="space-y-3 border-t border-line p-5">
            <Link href={START_FREE_HREF as never} className={cn(buttonVariants({ size: "lg" }), "w-full")}>{t("getStarted")}</Link>
            <Link href="/contact" className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "w-full")}>{t("cta")}</Link>
            {loginUrl && <a href={loginUrl} className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "w-full")}>{t("login")}</a>}
            <LanguageSwitcher className="justify-center pt-1" />
          </div>
        </div>
      </dialog>
    </>
  );
}
