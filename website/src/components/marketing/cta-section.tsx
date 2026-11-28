import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";

export async function CtaSection() {
  const t = await getTranslations("cta");
  return (
    <section className="bg-white px-4 pb-20 md:pb-28">
      <Reveal className="relative mx-auto max-w-[76rem] overflow-hidden rounded-[1.75rem] bg-navy px-6 py-16 text-center md:px-16 md:py-20">
        <div aria-hidden className="absolute inset-0 opacity-[0.08] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px]" />
        <div aria-hidden className="absolute -left-24 -top-24 size-72 rounded-full bg-teal/25 blur-3xl" />
        <div aria-hidden className="absolute -bottom-32 -right-16 size-80 rounded-full bg-teal-300/10 blur-3xl" />
        <div className="relative">
          <h2 className="mx-auto max-w-3xl text-3xl font-bold text-white md:text-[2.75rem] md:leading-tight">{t("title")}</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-on-navy-muted">{t("lead")}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/demo" className={buttonVariants({ variant: "light", size: "lg" })}>{t("primary")} <ArrowRight /></Link>
            <Link href="/contact" className={buttonVariants({ variant: "outlineLight", size: "lg" })}>{t("secondary")}</Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
