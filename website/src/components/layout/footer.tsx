import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { CookieSettingsButton } from "@/components/analytics/cookie-settings-button";
import { CONTACT_EMAIL, GA_MEASUREMENT_ID } from "@/lib/site";
import { FACEBOOK_URL, INSTAGRAM_URL } from "@/lib/structured-data";
import { FORM_TEMPLATES_PAGE, FORM_TEMPLATES_PATHNAME } from "@/content/form-templates";
import { Logo } from "./logo";
import { LanguageSwitcher } from "./language-switcher";
import { StartFreeLink } from "./start-free-link";

export async function Footer() {
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");
  const locale = await getLocale();
  const year = new Date().getFullYear();
  const col = "space-y-2.5 text-sm";
  const link = "text-on-navy-muted transition-colors hover:text-white";
  return (
    <footer className="bg-navy-950 text-on-navy">
      <div className="container-page grid gap-12 py-16 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="max-w-xs">
          <Logo onDark />
          <p className="mt-4 font-display text-lg font-semibold text-white">{t("tagline")}</p>
          <p className="mt-2 text-sm leading-relaxed text-on-navy-muted">{t("description")}</p>
        </div>
        <nav aria-label={t("product")}>
          <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-white">{t("product")}</h2>
          <ul className={col}>
            <li><Link className={link} href="/platform">{nav("platform")}</Link></li>
            <li><Link className={link} href="/features">{nav("features")}</Link></li>
            <li><Link className={link} href="/demo">{nav("demo")}</Link></li>
            <li><Link className={link} href="/pricing">{nav("pricing")}</Link></li>
          </ul>
        </nav>
        <nav aria-label={t("solutions")}>
          <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-white">{t("solutions")}</h2>
          <ul className={col}>
            <li><Link className={link} href="/solutions/dental-clinics">{t("dentalClinics")}</Link></li>
            <li><Link className={link} href="/solutions/microbiology-laboratories">{t("laboratories")}</Link></li>
            <li><Link className={link} href="/solutions">{t("otherPractices")}</Link></li>
            <li><Link className={link} href="/resources">{nav("resources")}</Link></li>
            {locale === "sr" && <li><Link className={link} href={FORM_TEMPLATES_PATHNAME}>{FORM_TEMPLATES_PAGE.name}</Link></li>}
          </ul>
        </nav>
        <nav aria-label={t("company")}>
          <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-white">{t("company")}</h2>
          <ul className={col}>
            <li><Link className={link} href="/about">{nav("about")}</Link></li>
            <li><Link className={link} href="/contact">{t("contact")}</Link></li>
            <li><StartFreeLink className={link}>{nav("getStarted")}</StartFreeLink></li>
            {CONTACT_EMAIL && <li><a className={link} href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>}
            <li><a className={link} href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer">Facebook</a></li>
            <li><a className={link} href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Instagram</a></li>
          </ul>
        </nav>
        <nav aria-label={t("legal")}>
          <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-white">{t("legal")}</h2>
          <ul className={col}>
            <li><Link className={link} href="/privacy">{t("privacy")}</Link></li>
            <li><Link className={link} href="/terms">{t("terms")}</Link></li>
            {GA_MEASUREMENT_ID && <li><CookieSettingsButton className={link} /></li>}
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-4 py-6 text-xs text-on-navy-muted sm:flex-row sm:items-center sm:justify-between">
          <p>{t("copyright", { year })} · {t("noPatientData")}</p>
          <LanguageSwitcher onDark />
        </div>
      </div>
    </footer>
  );
}
