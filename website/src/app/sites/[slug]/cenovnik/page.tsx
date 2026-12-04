import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { fetchPublishedSite } from "@/server/sites-api";
import { siteSlugFromHost } from "@/lib/site-host";
import { telHref } from "@/components/sites/site-parts";
import { isHiddenFromSearch } from "@/lib/site-seo";

async function loadSite(params: Promise<{ slug: string }>) {
  const { slug } = await params;
  const site = await fetchPublishedSite(slug.toLowerCase());
  if (!site?.priceList?.length) notFound();
  return { site, priceList: site.priceList, slug: slug.toLowerCase() };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { site } = await loadSite(params);
  return {
    title: `Cenovnik · ${site.clinicName}`,
    description: `Usluge i cene: ${site.clinicName}.`,
    ...(isHiddenFromSearch(site.slug) ? { robots: { index: false, follow: false } } : {}),
  };
}

/** The clinic's full price list: one folding section per category (a long list stays short on a phone). */
export default async function PriceListPage({ params }: { params: Promise<{ slug: string }> }) {
  const { site, priceList, slug } = await loadSite(params);
  const isOwnHost = !!siteSlugFromHost((await headers()).get("host"), process.env.SITES_ROOT_DOMAIN);
  const home = isOwnHost ? "/" : `/s/${slug}`;
  const accent = site.colorHex;
  const hasPrices = priceList.some((c) => c.fromPrice);
  return (
    <main className="min-h-screen bg-white px-5 py-10 text-slate-800">
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <a href={home} className="self-start text-sm font-semibold no-underline" style={{ color: accent }}>← {site.clinicName}</a>
        <h1 className="m-0 text-3xl font-extrabold">Cenovnik</h1>
        {hasPrices && <p className="m-0 text-slate-600">Cene su u dinarima. Tačan iznos dobijate posle pregleda, pre početka lečenja.</p>}
        <nav aria-label="Kategorije" className="flex flex-wrap gap-2">
          {priceList.map((c) => (
            <a key={c.anchor} href={`#${c.anchor}`} className="rounded-full border border-slate-200 px-3 py-1 text-sm text-inherit no-underline hover:border-slate-400">{c.name}</a>
          ))}
        </nav>
        <div className="flex flex-col gap-3">
          {priceList.map((c, i) => (
            <details key={c.anchor} id={c.anchor} open={i === 0} className="group scroll-mt-4 rounded-2xl border border-slate-200">
              <summary className="flex cursor-pointer list-none flex-wrap items-baseline justify-between gap-2 px-5 py-4 [&::-webkit-details-marker]:hidden">
                <span className="text-lg font-bold">{c.name} <span className="text-sm font-normal text-slate-500">({c.items.length})</span></span>
                <span className="flex items-center gap-3 text-sm">
                  {c.fromPrice && <span className="font-semibold tabular-nums" style={{ color: accent }}>{c.fromPrice}</span>}
                  <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
                </span>
              </summary>
              <ul className="m-0 list-none border-t border-slate-100 p-0 px-5">
                {c.items.map((item) => (
                  <li key={item.name} className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-slate-100 py-3 last:border-0">
                    <span>{item.name}</span>
                    <span className="whitespace-nowrap font-semibold tabular-nums">{item.price}</span>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
        {site.contact.phone && (
          <p className="m-0 text-slate-600">Pitanja o cenama: <a href={telHref(site.contact.phone)} className="font-semibold" style={{ color: accent }}>{site.contact.phone}</a></p>
        )}
      </div>
    </main>
  );
}
