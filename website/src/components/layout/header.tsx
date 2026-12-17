import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { APP_URL } from "@/lib/site";
import { START_FREE_HREF } from "@/content/plans";
import { Logo } from "./logo";
import { NavLink } from "./nav-link";
import { MobileNav } from "./mobile-nav";
import { LanguageSwitcher } from "./language-switcher";
import { NAV_ITEMS } from "./nav-items";

export async function Header() {
  const t = await getTranslations("nav");
  const loginUrl = APP_URL ? `${APP_URL}/login` : null;
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-white/80 backdrop-blur-xl supports-[backdrop-filter]:bg-white/70">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-navy focus:px-4 focus:py-2 focus:text-white">
        {t("skip")}
      </a>
      <div className="container-page flex h-16 items-center gap-6">
        <Link href="/" aria-label={t("home")} className="shrink-0 rounded-lg"><Logo /></Link>
        <nav aria-label={t("mainNav")} className="hidden flex-1 justify-center lg:flex">
          <ul className="flex items-center gap-0.5">
            {NAV_ITEMS.map((i) => <li key={i.key}><NavLink href={i.href}>{t(i.key)}</NavLink></li>)}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <LanguageSwitcher className="hidden lg:inline-flex" />
          {loginUrl && <a href={loginUrl} className={buttonVariants({ variant: "ghost", size: "sm", className: "hidden lg:inline-flex" })}>{t("login")}</a>}
          <Link href="/contact" className={buttonVariants({ variant: "ghost", size: "sm", className: "hidden xl:inline-flex" })}>{t("cta")}</Link>
          <Link href={START_FREE_HREF as never} className={buttonVariants({ size: "sm", className: "hidden sm:inline-flex" })}>{t("getStarted")}</Link>
          <MobileNav loginUrl={loginUrl} />
        </div>
      </div>
    </header>
  );
}
