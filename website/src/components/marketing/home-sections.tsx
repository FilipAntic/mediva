import { getTranslations } from "next-intl/server";
import { ArrowRight, CalendarDays, Check, ChartColumn, ListChecks, ShieldCheck, Stethoscope } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/section";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { ProductScreen, ScreenBody, type ScreenKey } from "@/components/product/screens";
import { ScreenFrame } from "@/components/product/screens/frame";
import { ShowcaseTabs } from "./showcase-tabs";
import { Faq } from "./faq";

type Item = { title: string; body: string };

/** Section 2 — the central promise: one connected workflow, four outcomes. */
export async function PromiseSection() {
  const t = await getTranslations("home.promise");
  const cards = t.raw("cards") as Item[];
  const icons = [CalendarDays, Stethoscope, ListChecks, ChartColumn];
  return (
    <Section tone="white">
      <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Stagger as="ol" className="mt-12 grid gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c, i) => {
          const I = icons[i];
          return (
            <StaggerItem as="li" key={c.title} className="relative bg-white p-6">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-lg bg-clinical text-navy"><I className="size-5" aria-hidden /></span>
                <span className="font-display text-sm font-bold tabular-nums text-teal-ink">0{i + 1}</span>
              </div>
              <h3 className="mt-5 text-lg font-bold">{c.title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{c.body}</p>
            </StaggerItem>
          );
        })}
      </Stagger>
    </Section>
  );
}

const SHOWCASE: ScreenKey[] = ["calendar", "patient", "odontogram", "plan", "followup", "finance"];

/** Section 3 — product showcase with six real screens and their practical value. */
export async function ShowcaseSection() {
  const t = await getTranslations("home.showcase");
  const s = await getTranslations("screens");
  const all = (t.raw as (key: string) => unknown)("items") as Record<string, { tab: string; title: string; body: string }>;
  const items = SHOWCASE.map((k) => ({ key: k, ...all[k] }));
  const windowTitle = (k: ScreenKey) => s(`window.${k}` as "window.calendar");
  const screens = items.map((it) => (
    <div key={it.key} role="img" aria-label={`${it.tab}: ${it.title}`}>
      <ScreenFrame title={windowTitle(it.key as ScreenKey)} badge={s("fictional")} sidebar active={it.key === "finance" ? "business" : it.key === "followup" ? "followup" : it.key === "calendar" ? "calendar" : "patients"}>
        <ScreenBody k={it.key as ScreenKey} />
      </ScreenFrame>
    </div>
  ));
  return (
    <Section tone="canvas" id="prikaz">
      <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <div className="mt-12"><ShowcaseTabs label={t("label")} items={items} screens={screens} /></div>
    </Section>
  );
}

/** Section 4 — AI documentation (practical, human confirms; simulation labelled where interactive). */
export async function VoiceSection() {
  const t = await getTranslations("home.voice");
  const b = await getTranslations("brand");
  const steps = t.raw("steps") as string[];
  return (
    <Section tone="white">
      <div className="grid gap-14 lg:grid-cols-[1fr_1.05fr] lg:items-center">
        <div>
          <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
          <ol className="mt-8 space-y-3">
            {steps.map((s, i) => (
              <li key={s} className="flex items-center gap-3.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-navy font-display text-xs font-bold text-white">{i + 1}</span>
                <span className="text-[0.9375rem] font-medium text-ink">{s}</span>
              </li>
            ))}
          </ol>
          <p className="mt-6 flex gap-2 text-sm leading-relaxed text-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />{b("aiDisclaimer")}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href={{ pathname: "/demo", hash: "voice" }} className={buttonVariants()}>{t("cta")} <ArrowRight /></Link>
            <span className="text-xs text-muted">{b("simulation")}</span>
          </div>
        </div>
        <Reveal><ProductScreen k="voice" label={t("visualLabel")} sidebar={false} /></Reveal>
      </div>
    </Section>
  );
}

/** Section 5 — patient follow-up. */
export async function FollowupSection() {
  const t = await getTranslations("home.followup");
  const items = t.raw("items") as Item[];
  return (
    <Section tone="clinical">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-start">
        <div>
          <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
          <ul className="mt-8 space-y-4">
            {items.map((it) => (
              <li key={it.title} className="flex gap-3">
                <Check className="mt-1 size-4 shrink-0 text-teal-ink" aria-hidden />
                <span><span className="block font-semibold text-ink">{it.title}</span><span className="block text-[0.9375rem] leading-relaxed text-muted">{it.body}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <Reveal className="space-y-4">
          <ProductScreen k="followup" label={t("visualLabel")} />
          <p className="rounded-lg border border-amber-200/70 bg-amber-soft px-4 py-3 text-sm leading-relaxed text-amber-ink">{t("note")}</p>
        </Reveal>
      </div>
    </Section>
  );
}

/** Section 6 — business visibility (operational, not official accounting). */
export async function BusinessSection() {
  const t = await getTranslations("home.business");
  const points = t.raw("points") as string[];
  return (
    <Section tone="white">
      <div className="grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <Reveal className="order-2 lg:order-1"><ProductScreen k="finance" label={t("visualLabel")} /></Reveal>
        <div className="order-1 lg:order-2">
          <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
          <ul className="mt-8 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
            {points.map((p) => <li key={p} className="flex gap-2.5 text-[0.9375rem]"><Check className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />{p}</li>)}
          </ul>
          <p className="mt-6 text-sm text-muted">{t("note")}</p>
        </div>
      </div>
    </Section>
  );
}

/** Section 7 — dental specifics. */
export async function DentalSection() {
  const t = await getTranslations("home.dental");
  const items = t.raw("items") as Item[];
  return (
    <Section tone="navy">
      <div className="grid gap-12 lg:grid-cols-[0.85fr_1.4fr]">
        <div>
          <SectionHeading eyebrow={t("eyebrow")} title={t("title")} onDark />
          <Link href="/solutions/dental-clinics" className={buttonVariants({ variant: "light", className: "mt-8" })}>{t("cta")} <ArrowRight /></Link>
        </div>
        <Stagger as="ul" className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {items.map((it) => (
            <StaggerItem as="li" key={it.title} className="border-t border-white/15 pt-4">
              <h3 className="font-display text-base font-bold text-white">{it.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-on-navy-muted">{it.body}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </Section>
  );
}

/** Section 8 — security and trust (only verified statements; shared with the platform page). */
export async function TrustSection({ tone = "white" }: { tone?: "white" | "canvas" }) {
  const t = await getTranslations("home.trust");
  const items = t.raw("items") as Item[];
  return (
    <Section tone={tone}>
      <SectionHeading eyebrow={t("eyebrow")} title={t("title")} />
      <Stagger as="ul" className="mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it) => (
          <StaggerItem as="li" key={it.title}>
            <h3 className="flex items-center gap-2 text-base font-bold"><ShieldCheck className="size-4 text-teal-ink" aria-hidden />{it.title}</h3>
            <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">{it.body}</p>
          </StaggerItem>
        ))}
      </Stagger>
    </Section>
  );
}

/** Section 9 — early access. */
export async function EarlyAccessSection() {
  const t = await getTranslations("home.early");
  const b = await getTranslations("brand");
  return (
    <section className="bg-white px-4 pb-20 md:pb-24">
      <Reveal className="relative mx-auto max-w-[76rem] overflow-hidden rounded-[1.5rem] bg-navy px-6 py-14 md:px-14 md:py-16">
        <div className="relative grid gap-8 md:grid-cols-[1.4fr_1fr] md:items-center">
          <div>
            <h2 className="text-3xl font-bold text-white md:text-[2.4rem] md:leading-tight">{t("title")}</h2>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-on-navy-muted">{t("lead")}</p>
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end">
            <Link href="/register" className={buttonVariants({ variant: "light", size: "lg" })}>{b("cta.early")} <ArrowRight /></Link>
            <Link href="/contact" className={buttonVariants({ variant: "outlineLight", size: "lg" })}>{b("cta.presentation")}</Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/** Section 10 — FAQ (purchase objections). */
export async function HomeFaq() {
  const t = await getTranslations("home.faq");
  const items = (await getTranslations("faq")).raw("items") as { q: string; a: string }[];
  return (
    <Section tone="canvas">
      <div className="grid gap-12 lg:grid-cols-[0.8fr_1.4fr]">
        <SectionHeading title={t("title")} />
        <Faq items={items} />
      </div>
    </Section>
  );
}
