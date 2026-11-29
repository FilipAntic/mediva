import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/section";
import { ScreenFrame } from "@/components/product/screens/frame";
import { CalendarScreen, PatientScreen, VoiceScreen } from "@/components/product/screens/screens";

/** Hero: message first, then a large view of the actual application (calendar + patient record) as visual proof. */
export async function Hero() {
  const t = await getTranslations("home.hero");
  const b = await getTranslations("brand");
  const s = await getTranslations("screens");
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-clinical via-white to-white">
      <div className="container-page pb-16 pt-12 md:pt-20">
        <div className="mx-auto max-w-3xl text-center animate-rise">
          <Eyebrow className="justify-center">{t("eyebrow")}</Eyebrow>
          <h1 className="text-[2.35rem] font-extrabold leading-[1.06] sm:text-5xl lg:text-[3.6rem]">{t("title")}</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted md:text-xl">{t("lead")}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/demo" className={buttonVariants({ size: "lg", className: "px-7" })}>{b("cta.howItWorks")} <ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" /></Link>
            <Link href="/contact" className={buttonVariants({ variant: "secondary", size: "lg" })}>{b("cta.presentation")}</Link>
          </div>
          <p className="mt-5 text-sm text-muted">{b("audience")} <span aria-hidden>·</span> <span className="font-display font-semibold text-navy">{b("tagline")}</span></p>
        </div>
        <div role="img" aria-label={t("visualLabel")} className="relative mx-auto mt-14 max-w-6xl animate-rise [animation-delay:120ms]">
          <ScreenFrame title={s("window.calendar")} badge={s("fictional")} sidebar active="calendar">
            <div className="grid lg:grid-cols-[1.35fr_1fr]">
              <CalendarScreen hours={9} compact />
              <div className="hidden border-l border-line lg:block"><PatientScreen /></div>
            </div>
          </ScreenFrame>
          <div className="absolute -bottom-10 right-4 hidden w-80 rounded-xl border border-line bg-white shadow-lift md:block lg:-right-6">
            <VoiceScreen compact />
          </div>
        </div>
      </div>
    </section>
  );
}
