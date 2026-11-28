import { getTranslations } from "next-intl/server";
import { ArrowRight, Play } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/section";
import { ProductShowcase } from "@/components/product/product-showcase";

export async function Hero() {
  const t = await getTranslations("home.hero");
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-clinical/70 via-white to-white">
      <div className="container-page grid items-center gap-16 pb-36 pt-14 md:pt-24 lg:grid-cols-[1fr_1.12fr] lg:gap-12 lg:pb-32">
        <div className="animate-rise">
          <Eyebrow>{t("eyebrow")}</Eyebrow>
          <h1 className="text-[2.6rem] font-extrabold leading-[1.04] sm:text-6xl lg:text-[4.1rem]">{t("title")}</h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted md:text-xl">{t("lead")}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/platform" className={buttonVariants({ size: "lg" })}>
              {t("ctaPrimary")} <ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" />
            </Link>
            <Link href="/demo" className={buttonVariants({ variant: "secondary", size: "lg" })}>
              <Play className="fill-current" /> {t("ctaSecondary")}
            </Link>
          </div>
          <p className="mt-6 text-sm text-muted">{t("note")}</p>
        </div>
        <div className="animate-rise [animation-delay:120ms]">
          <ProductShowcase />
        </div>
      </div>
    </section>
  );
}
