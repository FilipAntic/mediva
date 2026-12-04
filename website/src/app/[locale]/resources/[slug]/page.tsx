import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { formatDate } from "@/lib/format";
import { ArrowLeft, ArrowRight, Info } from "lucide-react";
import { routing, type Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { ARTICLES, articleBySlug, type Block } from "@/content/resources";
import { FEATURES } from "@/content/modules";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/marketing/blocks";
import { CtaSection } from "@/components/marketing/cta-section";

export const dynamicParams = false;

export function generateStaticParams() {
  return ARTICLES.filter((a) => a.status === "published").map((a) => ({ locale: a.locale, slug: a.slug }));
}

function counterpart(locale: Locale, translationKey: string, other: Locale) {
  return ARTICLES.find((a) => a.translationKey === translationKey && a.locale === other && a.status === "published") ?? null;
}

export async function generateMetadata({ params }: PageProps<"/[locale]/resources/[slug]">): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const a = articleBySlug(locale, slug);
  if (!a) return {};
  const hrefFor: Partial<Record<Locale, { pathname: "/resources/[slug]"; params: { slug: string } } | null>> = {};
  for (const other of routing.locales) {
    const c = other === locale ? a : counterpart(locale, a.translationKey, other);
    hrefFor[other] = c ? { pathname: "/resources/[slug]", params: { slug: c.slug } } : null;
  }
  const meta = pageMetadata({ locale, href: { pathname: "/resources/[slug]", params: { slug } }, hrefFor, title: a.seoTitle, description: a.metaDescription, noindex: a.noindex, ogType: "article" });
  return { ...meta, keywords: [a.primaryKeyword, ...a.secondaryKeywords], openGraph: { ...meta.openGraph, type: "article", publishedTime: a.published, modifiedTime: a.updated } };
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.type) {
          case "h2": return <h2 key={i} className="mt-12 text-2xl font-bold">{b.text}</h2>;
          case "p": return <p key={i} className="mt-5 text-lg leading-[1.75] text-ink/85">{b.text}</p>;
          case "ul": return <ul key={i} className="mt-5 list-disc space-y-2 pl-6 text-lg leading-relaxed text-ink/85 marker:text-teal">{b.items.map((x) => <li key={x}>{x}</li>)}</ul>;
          case "ol": return <ol key={i} className="mt-5 list-decimal space-y-2 pl-6 text-lg leading-relaxed text-ink/85 marker:text-teal-ink">{b.items.map((x) => <li key={x}>{x}</li>)}</ol>;
          case "h3": return <h3 key={i} className="mt-8 text-xl font-bold">{b.text}</h3>;
          case "table":
            return (
              <figure key={i} className="mt-8 xl:-mx-40 lg:-mx-24">
                <div className="overflow-x-auto rounded-card border border-line">
                  <table className="w-full min-w-[880px] border-collapse text-left text-sm">
                    <thead className="bg-clinical/60">
                      <tr>{b.head.map((h) => <th key={h} scope="col" className="px-3 py-2.5 align-bottom font-semibold text-ink">{h}</th>)}</tr>
                    </thead>
                    <tbody>
                      {b.rows.map((r) => (
                        <tr key={r[0]} className={`border-t border-line align-top ${r[0] === "Mediva" ? "bg-teal/5" : ""}`}>
                          {r.map((c, ci) => ci === 0
                            ? <th key={ci} scope="row" className="px-3 py-2.5 font-semibold text-ink">{c}</th>
                            : <td key={ci} className="px-3 py-2.5 text-ink/85">{c}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {b.caption && <figcaption className="mt-2 text-sm text-muted">{b.caption}</figcaption>}
              </figure>
            );
          case "links":
            return (
              <nav key={i} aria-label={b.title} className="mt-10 rounded-card border border-line p-5">
                <h2 className="text-lg font-bold">{b.title}</h2>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {b.items.map((l) => <li key={l.href}><Link href={l.href} className="text-teal-ink underline-offset-4 hover:underline">{l.label} →</Link></li>)}
                </ul>
              </nav>
            );
          case "note": return <aside key={i} className="mt-10 flex gap-3 rounded-card border border-line bg-clinical/60 p-5 text-[0.9375rem] leading-relaxed text-ink"><Info className="mt-0.5 size-5 shrink-0 text-teal-ink" aria-hidden />{b.text}</aside>;
        }
      })}
    </>
  );
}

export default async function ArticlePage({ params }: PageProps<"/[locale]/resources/[slug]">) {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const a = articleBySlug(locale, slug);
  if (!a) notFound();
  const t = await getTranslations("resources");
  const nav = await getTranslations("nav");
  const tf = await getTranslations("features");
  const date = (iso: string) => formatDate(locale, new Date(`${iso}T12:00:00Z`));
  const feature = a.feature ? FEATURES.find((f) => f.key === a.feature) : null;
  const related = a.related.map((k) => ARTICLES.find((x) => x.translationKey === k && x.locale === locale && x.status === "published")).filter(Boolean);
  const url = absoluteUrl({ pathname: "/resources/[slug]", params: { slug } }, locale);
  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Article", headline: a.title, description: a.metaDescription, inLanguage: locale === "sr" ? "sr-Latn" : "en",
        datePublished: a.published, dateModified: a.updated, mainEntityOfPage: url, author: { "@type": "Organization", name: a.author },
        publisher: { "@id": `${SITE_URL}/#organization` }, keywords: [a.primaryKeyword, ...a.secondaryKeywords].join(", "),
      }} />
      <article className="container-page pb-20 pt-10 md:pt-14">
        <div className="mx-auto max-w-[46rem]">
          <Breadcrumbs items={[{ name: nav("resources"), href: "/resources" }, { name: a.title, href: { pathname: "/resources/[slug]", params: { slug } } }]} />
          <header>
            <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">{a.title}</h1>
            <p className="mt-5 text-xl leading-relaxed text-muted">{a.summary}</p>
            <p className="mt-6 flex flex-wrap gap-x-3 gap-y-1 border-y border-line py-3 text-sm text-muted">
              <span>{t("by", { author: a.author })}</span><span aria-hidden>·</span>
              <time dateTime={a.published}>{t("published", { date: date(a.published) })}</time>
              {a.updated !== a.published && <><span aria-hidden>·</span><time dateTime={a.updated}>{t("updated", { date: date(a.updated) })}</time></>}
              <span aria-hidden>·</span><span>{t("readingTime", { minutes: a.readingMinutes })}</span>
            </p>
          </header>
          <Blocks blocks={a.body} />
          <footer className="mt-14 space-y-6">
            {feature && (
              <Link href={{ pathname: "/features/[slug]", params: { slug: feature.slug[locale] } }} className="group flex items-center justify-between gap-4 rounded-card border border-line p-5 hover:border-teal/40 hover:shadow-soft">
                <span><span className="block text-xs font-bold uppercase tracking-wider text-teal-ink">{t("relatedFeature")}</span><span className="mt-1 block font-display text-lg font-bold">{tf(`items.${feature.key}.h1`)}</span></span>
                <ArrowRight className="size-5 shrink-0 text-teal-ink transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            )}
            {related.length > 0 && (
              <div>
                <h2 className="text-lg font-bold">{t("related")}</h2>
                <ul className="mt-3 space-y-2">
                  {related.map((r) => <li key={r!.slug}><Link href={{ pathname: "/resources/[slug]", params: { slug: r!.slug } }} className="text-teal-ink underline-offset-4 hover:underline">{r!.title}</Link></li>)}
                </ul>
              </div>
            )}
            <Link href="/resources" className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden />{t("backToList")}</Link>
          </footer>
        </div>
      </article>
      <CtaSection title={(await getTranslations("brand"))("promise")} lead={(await getTranslations("brand"))("description")} primary={{ label: (await getTranslations("brand"))("cta.demo"), href: "/demo" }} secondary={{ label: (await getTranslations("brand"))("cta.presentation"), href: "/contact" }} />
    </>
  );
}
