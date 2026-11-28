import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Eyebrow, Section, SectionHeading } from "@/components/ui/section";
import { Stagger, StaggerItem } from "@/components/motion/reveal";
import { JsonLd } from "@/components/seo/json-ld";
import { absoluteUrl } from "@/lib/seo";
import { breadcrumbLd } from "@/lib/structured-data";
import { cn } from "@/lib/utils";

type Href = Parameters<typeof absoluteUrl>[0];
export type Crumb = { name: string; href: Href };

/** Visible breadcrumbs + matching BreadcrumbList structured data. */
export async function Breadcrumbs({ items }: { items: Crumb[] }) {
  const t = await getTranslations("common");
  const locale = (await getLocale()) as Locale;
  const all: Crumb[] = [{ name: t("breadcrumbHome"), href: "/" }, ...items];
  return (
    <>
      <JsonLd data={breadcrumbLd(all.map((c) => ({ name: c.name, url: absoluteUrl(c.href, locale) })))} />
      <nav aria-label="Breadcrumb" className="mb-6">
        <ol className="flex flex-wrap items-center gap-1 text-sm text-muted">
          {all.map((c, i) => (
            <li key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3.5 text-line-strong" aria-hidden />}
              {i < all.length - 1 ? <Link href={c.href as never} className="hover:text-ink">{c.name}</Link> : <span aria-current="page" className="text-ink">{c.name}</span>}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}

export async function PageHero({ eyebrow, title, lead, crumbs, children, tone = "clinical" }: {
  eyebrow?: string; title: string; lead?: string; crumbs?: Crumb[]; children?: React.ReactNode; tone?: "clinical" | "white";
}) {
  return (
    <section className={cn("relative overflow-hidden", tone === "clinical" ? "bg-gradient-to-b from-clinical/80 to-white" : "bg-white")}>
      <div aria-hidden className="absolute right-0 top-0 -z-0 h-full w-1/2 bg-grid opacity-60 [mask-image:linear-gradient(to_left,black,transparent)]" />
      <div className="container-page relative pb-14 pt-10 md:pb-20 md:pt-14">
        {crumbs && <Breadcrumbs items={crumbs} />}
        <div className="max-w-3xl animate-rise">
          {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
          <h1 className="text-4xl font-extrabold leading-[1.06] md:text-[3.25rem]">{title}</h1>
          {lead && <p className="mt-5 text-lg leading-relaxed text-muted md:text-xl">{lead}</p>}
          {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
        </div>
      </div>
    </section>
  );
}

export function ItemGrid({ title, lead, items, tone = "white", cols = 3, numbered, id }: {
  title?: string; lead?: string; items: { title: string; body: string }[]; tone?: "white" | "canvas" | "clinical" | "navy"; cols?: 2 | 3 | 4; numbered?: boolean; id?: string;
}) {
  const onDark = tone === "navy";
  const grid = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[cols];
  return (
    <Section tone={tone} id={id}>
      {title && <SectionHeading title={title} lead={lead} onDark={onDark} />}
      <Stagger as="ul" className={cn("grid gap-4", title && "mt-12", grid)}>
        {items.map((it, i) => (
          <StaggerItem as="li" key={it.title} className={cn("rounded-card border p-6", onDark ? "border-white/10 bg-white/[0.04]" : "border-line bg-white")}>
            {numbered && <span className={cn("font-display text-sm font-bold tabular-nums", onDark ? "text-teal-300" : "text-teal-ink")}>0{i + 1}</span>}
            <h3 className={cn("text-lg font-bold", numbered && "mt-2", onDark && "text-white")}>{it.title}</h3>
            <p className={cn("mt-2 text-[0.9375rem] leading-relaxed", onDark ? "text-on-navy-muted" : "text-muted")}>{it.body}</p>
          </StaggerItem>
        ))}
      </Stagger>
    </Section>
  );
}
