import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { siteSlugFromHost } from "@/lib/site-host";
import { isHiddenFromSearch } from "@/lib/site-seo";
import { fetchPublishedSite, type PublicSite } from "@/server/sites-api";
import { SvetaoSite } from "@/components/sites/svetao";
import { KlasicanSite } from "@/components/sites/klasican";
import { TopaoSite } from "@/components/sites/topao";
import { RevealOnScroll } from "@/components/sites/site-motion";

const LOOKS = { svetao: SvetaoSite, klasican: KlasicanSite, topao: TopaoSite } as const;

async function loadSite(params: Promise<{ slug: string }>): Promise<PublicSite> {
  const { slug } = await params;
  const site = await fetchPublishedSite(slug.toLowerCase());
  if (!site) notFound();
  return site;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const site = await loadSite(params);
  const city = site.contact.address?.split(",").pop()?.trim();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const shareImage = site.coverPhoto ?? site.logo;
  return {
    title: site.clinicName,
    alternates: { canonical: `${origin}/` },
    ...(isHiddenFromSearch(site.slug) ? { robots: { index: false, follow: false } } : {}),
    icons: site.logo ? { icon: site.logo, apple: site.logo } : undefined,
    openGraph: { title: site.clinicName, type: "website", locale: "sr_RS", ...(shareImage ? { images: [`${origin}${shareImage}`] } : {}) },
    description: site.about ?? `${site.clinicName}${city ? `, ${city}` : ""}. Radno vreme, usluge i zakazivanje termina.`,
  };
}

/** Structured data so search engines know this is a dental practice (name, address, phone only). */
function dentistLd(site: PublicSite) {
  return {
    "@context": "https://schema.org",
    "@type": "Dentist",
    name: site.clinicName,
    ...(site.contact.address ? { address: site.contact.address } : {}),
    ...(site.contact.phone ? { telephone: site.contact.phone } : {}),
  };
}

/** On the clinic's own subdomain the list is at /cenovnik; on the preview address at /s/<slug>/cenovnik. */
async function priceListPath(slug: string): Promise<string> {
  const host = (await headers()).get("host");
  return siteSlugFromHost(host, process.env.SITES_ROOT_DOMAIN) ? "/cenovnik" : `/s/${slug.toLowerCase()}/cenovnik`;
}

export default async function ClinicSitePage({ params }: { params: Promise<{ slug: string }> }) {
  const site = await loadSite(params);
  const Look = LOOKS[site.look] ?? SvetaoSite;
  const priceListHref = await priceListPath((await params).slug);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dentistLd(site)).replace(/</g, "\\u003c") }} />
      <Look site={site} priceListHref={priceListHref} />
      <RevealOnScroll />
    </>
  );
}
