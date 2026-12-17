import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, Check, FileText, Mic, PenLine, ShieldCheck, Sparkles, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/section";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { ProductScreen, ScreenBody, type ScreenKey } from "@/components/product/screens";
import { FEATURES } from "@/content/modules";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { ScreenFrame } from "@/components/product/screens/frame";
import { ShowcaseTabs } from "./showcase-tabs";
import { Faq } from "./faq";
import { START_FREE_HREF } from "@/content/plans";

type Item = { title: string; body: string };

/** Section 2 — everyday problems and what changes: concrete situations instead of a module list. */
export async function ProblemsSection() {
  const t = await getTranslations("home.problems");
  const items = t.raw("items") as { problem: string; solution: string }[];
  return (
    <Section tone="white">
      <SectionHeading eyebrow={t("eyebrow")} title={t("title")} />
      <Stagger as="ul" className="mt-12 divide-y divide-line overflow-hidden rounded-panel border border-line">
        {items.map((it) => (
          <StaggerItem as="li" key={it.problem} className="grid md:grid-cols-2">
            <div className="flex gap-3 bg-canvas/60 p-5 md:p-6">
              <X className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
              <p><span className="sr-only">{t("before")}: </span><span className="text-[0.9375rem] leading-relaxed text-muted">{it.problem}</span></p>
            </div>
            <div className="flex gap-3 bg-white p-5 md:p-6">
              <Check className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />
              <p><span className="sr-only">{t("after")}: </span><span className="text-[0.9375rem] font-medium leading-relaxed text-ink">{it.solution}</span></p>
            </div>
          </StaggerItem>
        ))}
      </Stagger>
      <div aria-hidden className="mt-3 hidden grid-cols-2 px-1 text-xs font-semibold uppercase tracking-wider text-muted md:grid">
        <span>{t("before")}</span><span className="pl-1 text-teal-ink">{t("after")}</span>
      </div>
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
      <p className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Link href="/demo" className="inline-flex items-center gap-1.5 font-semibold text-teal-ink hover:underline">{t("demoLink")} <ArrowRight className="size-4" aria-hidden /></Link>
        <span className="text-sm text-muted">{t("demoNote")}</span>
      </p>
    </Section>
  );
}

/** Section 4 — AI documentation as a visible pipeline: speech → transcript → draft → dentist's review and signature. */
export async function VoiceSection() {
  const t = await getTranslations("home.voice");
  const sv = await getTranslations("screens.voice");
  const b = await getTranslations("brand");
  const stages = t.raw("stages") as { label: string; title: string }[];
  const fields = ["tooth", "procedure", "medication", "followUp"] as const;
  const icons = [Mic, FileText, Sparkles, PenLine];
  const card = "flex flex-col rounded-card border border-line bg-white p-4 shadow-soft";
  const head = (i: number) => {
    const I = icons[i];
    return (
      <div className="mb-3 flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-full bg-navy text-white"><I className="size-3.5" aria-hidden /></span>
        <span className="text-xs font-bold uppercase tracking-wider text-teal-ink">{i + 1}. {stages[i].label}</span>
      </div>
    );
  };
  return (
    <Section tone="white" id="ai-diktiranje">
      <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Stagger as="ol" aria-label={t("visualLabel")} className="mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StaggerItem as="li" className={card}>
          {head(0)}
          <p className="text-sm font-semibold text-ink">{stages[0].title}</p>
          <blockquote className="mt-3 rounded-lg bg-navy p-3 text-sm font-medium leading-relaxed text-white">„{sv("quote")}“</blockquote>
        </StaggerItem>
        <StaggerItem as="li" className={card}>
          {head(1)}
          <p className="text-sm font-semibold text-ink">{stages[1].title}</p>
          <p className="mt-3 rounded-lg border border-dashed border-line-strong bg-canvas p-3 font-mono text-[0.8125rem] leading-relaxed text-muted">{t("transcript")}</p>
        </StaggerItem>
        <StaggerItem as="li" className={card}>
          {head(2)}
          <p className="text-sm font-semibold text-ink">{stages[2].title}</p>
          <dl className="mt-3 flex-1 divide-y divide-line rounded-lg border border-line text-[0.8125rem]">
            {fields.map((f) => (
              <div key={f} className="grid grid-cols-[5.5rem_1fr] gap-2 px-3 py-2">
                <dt className="text-muted">{sv(`fields.${f}`)}</dt>
                <dd><span className="block font-semibold text-ink">{sv(`values.${f}`)}</span><span className="block text-[0.6875rem] italic text-muted">{sv("source")}: „{sv(`sources.${f}`)}“</span></dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 rounded-md bg-amber-soft px-2 py-1 text-[0.6875rem] font-semibold text-amber-ink">{sv("status")}</p>
        </StaggerItem>
        <StaggerItem as="li" className={card}>
          {head(3)}
          <p className="text-sm font-semibold text-ink">{stages[3].title}</p>
          <ul className="mt-3 flex-1 space-y-2">
            {(t.raw("review") as string[]).map((r) => <li key={r} className="flex gap-2 text-sm text-ink"><Check className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />{r}</li>)}
          </ul>
          <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-muted">{t("signed")}</p>
        </StaggerItem>
      </Stagger>
      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <ul className="space-y-2.5">
          {[b("aiDisclaimer"), ...(t.raw("notes") as string[])].map((n) => (
            <li key={n} className="flex gap-2 text-sm leading-relaxed text-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />{n}</li>
          ))}
        </ul>
        <div className="lg:text-right">
          <Link href={{ pathname: "/demo", hash: "voice" }} className={buttonVariants()}>{t("cta")} <ArrowRight /></Link>
          <p className="mt-2 text-xs text-muted">{t("simulation")}</p>
        </div>
      </div>
    </Section>
  );
}

type BoardRow = { patient: string; reason: string; next: string; owner?: string; status: "pending" | "assigned" | "contacted" | "closedAuto"; priority: "high" | "normal" | "low" };

/** Section 5 — follow-up: what lands on the list, a realistic task board, and who does what (system vs team vs not automatic). */
export async function FollowupSection() {
  const t = await getTranslations("home.followup");
  const s = await getTranslations("screens");
  const locale = (await getLocale()) as Locale;
  const board = t.raw("board") as { title: string; open: string; columns: string[]; rows: BoardRow[]; status: Record<string, string>; priority: Record<string, string>; unassigned: string; note: string };
  const how = t.raw("how") as Item[];
  const fu = FEATURES.find((f) => f.key === "followUp")!;
  const statusCls: Record<BoardRow["status"], string> = {
    pending: "bg-canvas text-muted ring-line-strong",
    assigned: "bg-clinical text-navy ring-navy/15",
    contacted: "bg-amber-soft text-amber-ink ring-amber-200",
    closedAuto: "bg-teal/10 text-teal-ink ring-teal/25",
  };
  const prioCls = { high: "bg-red-600", normal: "bg-navy/40", low: "bg-line-strong" };
  return (
    <Section tone="clinical" id="pracenje">
      <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-end">
        <SectionHeading eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
        <div>
          <p className="text-sm font-bold text-ink">{t("reasonsTitle")}</p>
          <ul className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {(t.raw("reasons") as string[]).map((r) => <li key={r} className="flex gap-2 text-[0.9375rem] leading-snug text-ink"><Check className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />{r}</li>)}
          </ul>
        </div>
      </div>

      <Reveal className="mt-10">
        <figure aria-label={t("visualLabel")} className="overflow-hidden rounded-panel border border-line bg-white shadow-lift">
          <div className="flex items-center justify-between gap-3 border-b border-line bg-canvas/70 px-4 py-2.5">
            <span className="flex items-center gap-2 text-sm font-bold text-ink">{board.title}<span className="whitespace-nowrap rounded-full bg-navy px-2 py-0.5 text-[0.6875rem] font-semibold text-white">{board.open}</span></span>
            <span className="whitespace-nowrap rounded-full bg-amber-soft px-2 py-0.5 text-[0.6875rem] font-semibold text-amber-ink">{s("fictional")}</span>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="hidden border-b border-line text-xs font-semibold uppercase tracking-wider text-muted md:table-header-group">
              <tr>{board.columns.map((c) => <th key={c} scope="col" className="px-4 py-2.5 font-semibold">{c}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {board.rows.map((r) => (
                <tr key={r.patient} className={cn("grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 px-4 py-3 md:table-row md:p-0", r.status === "closedAuto" && "bg-canvas/50")}>
                  <td className="md:px-4 md:py-3">
                    <span className="flex items-center gap-2 font-semibold text-ink">
                      <span className={cn("size-2 shrink-0 rounded-full", prioCls[r.priority])} title={board.priority[r.priority]} aria-hidden />
                      <span className={cn(r.status === "closedAuto" && "text-muted line-through decoration-line-strong")}>{r.patient}</span>
                      <span className="sr-only">({board.priority[r.priority]})</span>
                    </span>
                  </td>
                  <td className="col-span-2 row-start-2 text-muted md:px-4 md:py-3">{r.reason}</td>
                  <td className="col-span-2 row-start-3 font-medium text-ink md:px-4 md:py-3"><span className="mr-1 text-muted md:hidden">→</span>{r.next}</td>
                  <td className="col-span-2 row-start-4 text-xs text-muted md:px-4 md:py-3 md:text-sm">{r.owner || <span className="italic">{board.unassigned}</span>}</td>
                  <td className="col-start-2 row-start-1 md:px-4 md:py-3">
                    <span className={cn("inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1", statusCls[r.status])}>{board.status[r.status]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <figcaption className="border-t border-line bg-canvas/50 px-4 py-2.5 text-xs leading-relaxed text-muted">{board.note}</figcaption>
        </figure>
      </Reveal>

      <ul className="mt-10 grid gap-6 md:grid-cols-3">
        {how.map((h, i) => (
          <li key={h.title} className={cn("rounded-card border p-5", i === 2 ? "border-amber-200/70 bg-amber-soft/60" : "border-line bg-white")}>
            <h3 className={cn("text-base font-bold", i === 2 ? "text-amber-ink" : "text-ink")}>{h.title}</h3>
            <p className={cn("mt-2 text-[0.9375rem] leading-relaxed", i === 2 ? "text-amber-ink" : "text-muted")}>{h.body}</p>
          </li>
        ))}
      </ul>
      <Link href={{ pathname: "/features/[slug]", params: { slug: fu.slug[locale] } }} className="mt-8 inline-flex items-center gap-1.5 font-semibold text-teal-ink hover:underline">{t("cta")} <ArrowRight className="size-4" aria-hidden /></Link>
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

/** Free start: the main conversion point; a presentation for those who prefer to talk first. */
export async function StartFreeSection() {
  const t = await getTranslations("home.start");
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
            <Link href={START_FREE_HREF as never} className={buttonVariants({ variant: "light", size: "lg" })}>{b("cta.startFree")} <ArrowRight /></Link>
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
