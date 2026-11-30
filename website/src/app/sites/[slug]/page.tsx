import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchPublishedSite, type PublicSite } from "@/server/sites-api";
import { SvetaoSite } from "@/components/sites/svetao";
import { KlasicanSite } from "@/components/sites/klasican";
import { TopaoSite } from "@/components/sites/topao";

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
  return {
    title: site.clinicName,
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

export default async function ClinicSitePage({ params }: { params: Promise<{ slug: string }> }) {
  const site = await loadSite(params);
  const Look = LOOKS[site.look] ?? SvetaoSite;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dentistLd(site)).replace(/</g, "\\u003c") }} />
      <Look site={site} />
    </>
  );
}
