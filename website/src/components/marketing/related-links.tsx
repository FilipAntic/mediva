import { getLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { FeatureKey } from "@/content/modules";
import { FEATURE_GUIDES, RELATED_LINKS, relatedLinkHref, type RelatedLinkGroup, type RelatedLinksPage } from "@/content/related-links";
import { Section, SectionHeading } from "@/components/ui/section";

function LinkList({ links, locale }: { links: RelatedLinkGroup["links"]; locale: Locale }) {
  return (
    <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {links.map(({ label, target }) => {
        const href = relatedLinkHref(target, locale);
        return href && (
          <li key={label}>
            <Link href={href} className="group flex h-full items-center justify-between gap-3 rounded-card border border-line bg-white px-5 py-4 font-semibold text-ink transition-colors hover:border-teal/40 hover:text-teal-ink">
              {label}
              <ArrowRight className="size-4 shrink-0 text-teal-ink transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Section with links from a main page to the features, guides and tools that go with it. */
export async function RelatedLinks({ page, tone = "white" }: { page: RelatedLinksPage; tone?: "white" | "canvas" }) {
  const locale = (await getLocale()) as Locale;
  const group = RELATED_LINKS[page][locale];
  if (!group) return null;
  return (
    <Section tone={tone} className="py-14 md:py-20">
      <SectionHeading title={group.title} />
      <LinkList links={group.links} locale={locale} />
    </Section>
  );
}

/** Guides for one feature; nothing when there is none in this language. */
export async function FeatureGuides({ feature }: { feature: FeatureKey }) {
  const locale = (await getLocale()) as Locale;
  const links = FEATURE_GUIDES[feature][locale];
  return links ? <LinkList links={links} locale={locale} /> : null;
}
