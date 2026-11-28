import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, Check, Quote, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/section";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { Waveform } from "@/components/product/waveform";
import { FEATURES, MODULES } from "@/content/modules";
import { Faq } from "./faq";

type Item = { title: string; body: string };

export async function Positioning() {
  const t = await getTranslations("home.positioning");
  const points = t.raw("points") as Item[];
  return (
    <Section tone="white" className="pt-8 md:pt-12">
      <div className="grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
        <Stagger as="ul" className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
          {points.map((p) => (
            <StaggerItem as="li" key={p.title} className="flex gap-3 rounded-card border border-line bg-white p-4">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-ink"><Check className="size-3.5" aria-hidden /></span>
              <span><span className="block font-display font-bold">{p.title}</span><span className="mt-0.5 block text-sm leading-relaxed text-muted">{p.body}</span></span>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </Section>
  );
}

export async function Problem() {
  const t = await getTranslations("home.problem");
  const items = t.raw("items") as Item[];
  return (
    <Section tone="canvas">
      <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Stagger as="ul" className="mt-14 grid gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it, i) => (
          <StaggerItem as="li" key={it.title} className="bg-white p-6 md:p-7">
            <span className="font-display text-sm font-bold tabular-nums text-teal-ink">0{i + 1}</span>
            <h3 className="mt-3 text-lg font-bold">{it.title}</h3>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{it.body}</p>
          </StaggerItem>
        ))}
      </Stagger>
    </Section>
  );
}

export async function SolutionFlow() {
  const t = await getTranslations("home.solution");
  const steps = t.raw("steps") as Item[];
  return (
    <Section tone="navy" className="overflow-hidden">
      <div aria-hidden className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:24px_24px]" />
      <div className="relative">
        <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} onDark />
        <Stagger as="ol" className="relative mt-16 grid gap-4 md:grid-cols-5">
          <span aria-hidden className="absolute left-0 right-0 top-[1.375rem] hidden h-px bg-gradient-to-r from-transparent via-teal-300/50 to-transparent md:block" />
          {steps.map((s, i) => (
            <StaggerItem as="li" key={s.title} className="relative">
              <span className="relative z-10 flex size-11 items-center justify-center rounded-full border border-teal-300/40 bg-navy-900 font-display text-sm font-bold text-teal-300">{i + 1}</span>
              <h3 className="mt-5 text-lg font-bold text-white">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-on-navy-muted">{s.body}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </Section>
  );
}

export async function ModuleGrid({ showAll = false }: { showAll?: boolean }) {
  const t = await getTranslations("home.modules");
  const tm = await getTranslations("modules");
  const locale = (await getLocale()) as "sr" | "en";
  const list = showAll ? MODULES : MODULES.filter((m) => ["clinic", "patients", "scheduling", "dental", "voice", "followup", "finance", "reports", "communication", "insightsAi", "inventory", "portal"].includes(m.key));
  return (
    <Section tone="white" id="moduli">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
        <Link href="/features" className={buttonVariants({ variant: "secondary" })}>{t("viewAll")} <ArrowRight /></Link>
      </div>
      <Stagger as="ul" className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((m) => {
          const feature = FEATURES.find((f) => f.key === m.feature);
          const available = m.status === "available";
          return (
            <StaggerItem as="li" key={m.key} className={`group relative flex flex-col rounded-card border p-6 transition-[border-color,box-shadow,transform] duration-300 ${available ? "border-line bg-white hover:-translate-y-0.5 hover:border-teal/40 hover:shadow-lift" : "border-dashed border-line-strong bg-canvas/60"}`}>
              <div className="flex items-start justify-between gap-3">
                <span className={`flex size-11 items-center justify-center rounded-xl ${available ? "bg-clinical text-navy" : "bg-white text-muted"}`}><Icon name={m.icon} className="size-5" /></span>
                <StatusBadge status={m.status} />
              </div>
              <h3 className="mt-5 text-lg font-bold">{tm(`${m.key}.name`)}</h3>
              <p className="mt-2 flex-1 text-[0.9375rem] leading-relaxed text-muted">{tm(`${m.key}.description`)}</p>
              <p className="mt-4 text-sm font-semibold text-ink">{tm(`${m.key}.benefit`)}</p>
              {available && feature && (
                <Link href={{ pathname: "/features/[slug]", params: { slug: feature.slug[locale] } }} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-teal-ink after:absolute after:inset-0 after:content-['']">
                  {t("details")} <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  <span className="sr-only">: {tm(`${m.key}.name`)}</span>
                </Link>
              )}
            </StaggerItem>
          );
        })}
      </Stagger>
    </Section>
  );
}

export async function VoiceSection() {
  const t = await getTranslations("home.voice");
  const steps = t.raw("steps") as Item[];
  const d = (k: string) => t(`draft.${k}` as never);
  const fields = [
    { label: d("tooth"), value: "36", src: "zub 36" },
    { label: d("procedure"), value: d("procedureValue"), src: "čišćenje kanala, ispiranje" },
    { label: d("medication"), value: d("medicationValue"), src: "postavljen privremeni lek" },
    { label: d("followUp"), value: d("followUpValue"), src: "kontrola za sedam dana" },
  ];
  return (
    <Section tone="clinical" className="overflow-hidden">
      <div className="grid gap-14 lg:grid-cols-[1fr_1.05fr] lg:items-center">
        <div>
          <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
          <ol className="mt-10 space-y-4">
            {steps.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.05} className="flex gap-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white font-display text-sm font-bold text-navy shadow-soft">{i + 1}</span>
                <span><span className="block font-display font-bold">{s.title}</span><span className="block text-[0.9375rem] leading-relaxed text-muted">{s.body}</span></span>
              </Reveal>
            ))}
          </ol>
          <Link href="/demo" className={buttonVariants({ className: "mt-10" })}>{t("cta")} <ArrowRight /></Link>
        </div>
        <Reveal className="space-y-4">
          <figure className="rounded-panel bg-navy p-6 text-white shadow-product">
            <figcaption className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.14em] text-teal-300">
              {t("quoteLabel")}<Waveform bars={18} className="h-6" />
            </figcaption>
            <blockquote lang="sr-Latn" className="mt-4 flex gap-3 font-display text-lg font-semibold leading-snug md:text-xl">
              <Quote className="mt-1 size-5 shrink-0 text-teal-300" aria-hidden />
              <p>{t("quote")}</p>
            </blockquote>
          </figure>
          <div className="rounded-panel border border-line bg-white p-5 shadow-lift md:p-6">
            <div className="flex items-center justify-between">
              <p className="font-display font-bold">{d("title")}</p>
              <span className="rounded-full bg-amber-soft px-2.5 py-0.5 text-xs font-semibold text-amber-ink">{d("status")}</span>
            </div>
            <dl className="mt-4 divide-y divide-line">
              {fields.map((f) => (
                <div key={f.label} className="grid grid-cols-[7.5rem_1fr] gap-3 py-3 text-sm">
                  <dt className="text-muted">{f.label}</dt>
                  <dd>
                    <span className="font-semibold text-ink">{f.value}</span>
                    <span className="mt-0.5 block text-xs text-muted">{d("source")}: <q lang="sr-Latn" className="italic">{f.src}</q></span>
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex items-center justify-between gap-4 border-t border-line pt-4">
              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />{t("disclaimer")}</p>
              <span aria-hidden className={buttonVariants({ size: "sm", className: "pointer-events-none" })}>{d("approve")}</span>
            </div>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

export async function HowItWorks() {
  const t = await getTranslations("home.how");
  const steps = t.raw("steps") as Item[];
  return (
    <Section tone="white">
      <SectionHeading eyebrow={t("eyebrow")} title={t("title")} align="center" />
      <Stagger as="ol" className="mx-auto mt-14 grid max-w-5xl gap-6 md:grid-cols-3">
        {steps.map((s, i) => (
          <StaggerItem as="li" key={s.title} className="relative rounded-card border border-line bg-canvas/50 p-7">
            <span className="font-display text-5xl font-extrabold text-clinical [-webkit-text-stroke:1px_var(--color-line-strong)]">{i + 1}</span>
            <h3 className="mt-4 text-xl font-bold">{s.title}</h3>
            <p className="mt-2 leading-relaxed text-muted">{s.body}</p>
          </StaggerItem>
        ))}
      </Stagger>
    </Section>
  );
}

export async function DentalSection() {
  const t = await getTranslations("home.dental");
  const items = t.raw("items") as Item[];
  return (
    <Section tone="canvas">
      <div className="grid gap-12 lg:grid-cols-[0.9fr_1.4fr]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
          <Link href="/solutions/dental-clinics" className={buttonVariants({ className: "mt-8" })}>{t("cta")} <ArrowRight /></Link>
        </div>
        <Stagger as="ul" className="grid gap-4 sm:grid-cols-2">
          {items.map((it) => (
            <StaggerItem as="li" key={it.title} className="rounded-card border border-line bg-white p-5">
              <h3 className="flex items-center gap-2 text-base font-bold"><span aria-hidden className="size-1.5 rounded-full bg-teal" />{it.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{it.body}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </Section>
  );
}

export async function TrustSection() {
  const t = await getTranslations("home.trust");
  const items = t.raw("items") as Item[];
  return (
    <Section tone="white">
      <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Stagger as="ul" className="mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it) => (
          <StaggerItem as="li" key={it.title} className="border-t-2 border-navy pt-5">
            <h3 className="text-lg font-bold">{it.title}</h3>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{it.body}</p>
          </StaggerItem>
        ))}
      </Stagger>
      <p className="mt-10 flex items-center gap-2 text-sm text-muted"><ShieldCheck className="size-4 text-teal-ink" aria-hidden />{t("note")}</p>
    </Section>
  );
}

export async function PricingPreview() {
  const t = await getTranslations("home.pricing");
  return (
    <Section tone="white" className="pt-0 md:pt-0">
      <Reveal className="flex flex-col items-start justify-between gap-6 rounded-panel border border-line bg-clinical/60 p-8 md:flex-row md:items-center md:p-10">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-ink">{t("eyebrow")}</p>
          <h2 className="mt-2 text-2xl font-bold md:text-3xl">{t("title")}</h2>
          <p className="mt-2 text-muted">{t("lead")}</p>
        </div>
        <Link href="/pricing" className={buttonVariants({ variant: "secondary" })}>{t("cta")} <ArrowRight /></Link>
      </Reveal>
    </Section>
  );
}

export async function HomeFaq() {
  const t = await getTranslations("home.faq");
  const tf = await getTranslations("faq");
  const items = tf.raw("items") as { q: string; a: string }[];
  return (
    <Section tone="canvas">
      <div className="grid gap-12 lg:grid-cols-[0.8fr_1.4fr]">
        <SectionHeading title={t("title")} />
        <Faq items={items} />
      </div>
    </Section>
  );
}
