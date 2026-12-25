import { getTranslations } from "next-intl/server";
import { ArrowRight, Play } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { ScreenFrame } from "@/components/product/screens/frame";
import { CalendarScreen, PatientScreen } from "@/components/product/screens/screens";
import { START_FREE_HREF } from "@/content/plans";

/**
 * Hero: the headline says what Mediva is (also for search), the slogan follows it; the brand tagline sits below the CTAs.
 * The application view underneath is proof, kept calm (no floating extras) so it supports the headline.
 */
export async function Hero() {
  const t = await getTranslations("home.hero");
  const b = await getTranslations("brand");
  const s = await getTranslations("screens");
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-clinical via-white to-white">
      <div className="container-page pb-16 pt-10 md:pt-16">
        <div className="mx-auto max-w-4xl text-center animate-rise">
          <Link href={START_FREE_HREF as never} className="inline-flex items-center gap-2 rounded-full border border-teal/30 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-teal-ink shadow-soft transition-colors hover:border-teal/60 sm:text-sm">
            <span className="size-1.5 rounded-full bg-teal" aria-hidden />
            {b("freeBadge")}
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
          <h1 className="mt-6 text-[2.4rem] font-extrabold leading-[1.04] tracking-tight sm:text-[3rem] lg:text-[3.5rem]">{t("title")}</h1>
          <p className="mt-5 font-display text-lg font-semibold text-navy md:text-xl">{t("slogan")}</p>
          <p className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-muted md:text-xl">{t("lead")}</p>
          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Link href="/demo" className={buttonVariants({ size: "lg", className: "px-7" })}>
              <Play className="fill-current" aria-hidden />
              {b("cta.tryDemo")}
            </Link>
            <Link href="/platform" className={buttonVariants({ variant: "secondary", size: "lg" })}>
              {b("cta.meet")} <ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" />
            </Link>
          </div>
          <p className="mt-5 font-display text-sm font-semibold text-navy">{b("tagline")}</p>
        </div>
        <div role="img" aria-label={t("visualLabel")} className="relative mx-auto mt-12 max-w-6xl animate-rise [animation-delay:120ms]">
          <ScreenFrame title={s("window.calendar")} badge={s("fictional")} sidebar active="calendar">
            <div className="grid lg:grid-cols-[1.35fr_1fr]">
              <CalendarScreen hours={9} compact />
              <div className="hidden border-l border-line lg:block"><PatientScreen /></div>
            </div>
          </ScreenFrame>
        </div>
      </div>
    </section>
  );
}
