import type { PublicSite } from "@/server/sites-api";
import { Brand, DentistAvatar, servicesCount, telHref } from "./site-parts";
import { GlassHeader } from "./site-motion";
import { Gallery } from "./gallery";
import { OpenNowBadge } from "./open-now-badge";
import { ContactDock } from "./contact-dock";
import { MADE_WITH_MEDIVA_URL } from "@/lib/site-seo";

import { RequestForm } from "./request-form";

/** Look "Svetao": airy and modern, white with the clinic colour as accent. */
export function SvetaoSite({ site, priceListHref }: { site: PublicSite; priceListHref: string }) {
  const accent = site.colorHex;
  const { address, phone, email } = site.contact;
  return (
    <div className="bg-white text-[#17313d] font-[family-name:var(--font-inter)] text-base leading-relaxed">
      <GlassHeader className="fixed inset-x-0 text-white data-[scrolled=true]:text-slate-700">
        <div className="site-header-inner mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5">
          <Brand name={site.clinicName} logo={site.logo} className="font-[family-name:var(--font-manrope)] text-xl font-extrabold" />
          <nav aria-label="Sadržaj sajta" className="hidden flex-wrap gap-x-7 gap-y-1 text-[15px] font-medium md:flex">
            {site.priceList && <a href="#usluge" className="text-inherit no-underline opacity-90 hover:opacity-100">Usluge</a>}
            {site.dentists && <a href="#tim" className="text-inherit no-underline opacity-90 hover:opacity-100">Tim</a>}
            {site.hours && <a href="#vreme" className="text-inherit no-underline opacity-90 hover:opacity-100">Radno vreme</a>}
            <a href="#kontakt" className="text-inherit no-underline opacity-90 hover:opacity-100">Kontakt</a>
          </nav>
          {site.acceptsRequests && <a href="#termin" className="rounded-full px-5 py-2.5 text-[15px] font-semibold text-white no-underline shadow-lg" style={{ background: accent }}>Zatražite termin</a>}
        </div>
      </GlassHeader>

      <section className="relative isolate flex min-h-[100svh] items-end overflow-hidden bg-[#0c1f27]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={site.coverPhoto ?? "/sites/svetao.jpg"} alt="" className="site-kenburns absolute inset-0 -z-20 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(8,24,32,.6)_0%,rgba(8,24,32,.18)_30%,rgba(8,24,32,.85)_100%)]" aria-hidden />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(8,24,32,.7)_0%,rgba(8,24,32,0)_65%)]" aria-hidden />
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 pb-[clamp(3.5rem,11vh,8rem)] pt-36 text-white">
          <OpenNowBadge hours={site.openingHours} className="self-start bg-white/15 text-white backdrop-blur-md" />
          <h1 className="site-rise m-0 max-w-[15ch] !text-white font-[family-name:var(--font-manrope)] text-[clamp(2.7rem,6.6vw,5.4rem)] font-extrabold leading-[1.02] tracking-[-0.02em] text-balance" style={{ "--rise-delay": "120ms" } as React.CSSProperties}>{site.clinicName}</h1>
          {site.about && <p className="site-rise m-0 max-w-[54ch] text-[clamp(1.05rem,1.6vw,1.3rem)] !text-white/90" style={{ "--rise-delay": "280ms" } as React.CSSProperties}>{site.about}</p>}
          <div className="site-rise flex flex-wrap gap-3" style={{ "--rise-delay": "440ms" } as React.CSSProperties}>
            {site.acceptsRequests && <a href="#termin" className="rounded-full bg-white px-7 py-4 font-semibold no-underline shadow-xl transition-transform hover:-translate-y-0.5" style={{ color: accent }}>Zatražite termin</a>}
            {phone && <a href={telHref(phone)} className="rounded-full border border-white/40 bg-white/10 px-7 py-4 font-semibold text-white no-underline backdrop-blur-md transition-colors hover:bg-white/20">{phone}</a>}
          </div>
          {address && <p className="site-rise m-0 text-sm !text-white/80" style={{ "--rise-delay": "580ms" } as React.CSSProperties}>{address}</p>}
        </div>
      </section>

      {site.priceList && site.priceList.length > 0 && (
        <section id="usluge" className="bg-[#f3f8f9] px-5 py-16">
          <div className="mx-auto flex max-w-6xl flex-col gap-7">
            <h2 data-reveal className="m-0 font-[family-name:var(--font-manrope)] text-3xl font-extrabold">Usluge</h2>
            <ul className="m-0 grid list-none gap-4 p-0 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
              {site.priceList.map((c, i) => (
                <li key={c.anchor} data-reveal style={{ "--reveal-delay": `${Math.min(i, 6) * 70}ms` } as React.CSSProperties}><a href={`${priceListHref}#${c.anchor}`} className="site-lift flex h-full flex-col gap-1 rounded-2xl bg-white p-6 text-inherit no-underline">
                  <span className="font-semibold">{c.name}</span>
                  <span className="text-sm text-slate-500">{servicesCount(c.items.length)}</span>
                  {c.fromPrice && <span className="text-sm font-semibold tabular-nums" style={{ color: accent }}>{c.fromPrice}</span>}
                </a></li>
              ))}
            </ul>
            <a href={priceListHref} className="self-start font-semibold underline underline-offset-4" style={{ color: accent }}>Ceo cenovnik →</a>
          </div>
        </section>
      )}

      <Gallery photos={site.gallery} title="Ordinacija" rounded="rounded-2xl" headingClass="font-[family-name:var(--font-manrope)] text-3xl font-extrabold" />

      {site.dentists && site.dentists.length > 0 && (
        <section id="tim" className="px-5 py-16">
          <div className="mx-auto flex max-w-6xl flex-col gap-7">
            <h2 data-reveal className="m-0 font-[family-name:var(--font-manrope)] text-3xl font-extrabold">Naš tim</h2>
            <ul className="m-0 grid list-none gap-6 p-0 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
              {site.dentists.map((d, i) => (
                <li key={d.name} data-reveal style={{ "--reveal-delay": `${Math.min(i, 6) * 70}ms` } as React.CSSProperties} className="flex items-center gap-4"><DentistAvatar name={d.name} photo={d.photo} colorHex={accent} size={88} /><span className="text-lg font-semibold">{d.name}</span></li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="bg-[#f3f8f9] px-5 py-16">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-6">
          {site.hours && (
            <div id="vreme" className="flex min-w-0 flex-[1_1_320px] flex-col gap-3 rounded-3xl bg-white p-7">
              <h2 data-reveal className="m-0 font-[family-name:var(--font-manrope)] text-2xl font-extrabold">Radno vreme</h2>
              {site.hours.map((h) => (
                <div key={h.days} className="flex justify-between gap-3 border-b border-slate-100 pb-2.5 tabular-nums"><span>{h.days}</span><strong className="font-semibold">{h.time}</strong></div>
              ))}
            </div>
          )}
          <div id="kontakt" className="flex min-w-0 flex-[1_1_320px] flex-col gap-3 rounded-3xl bg-white p-7">
            <h2 data-reveal className="m-0 font-[family-name:var(--font-manrope)] text-2xl font-extrabold">Kontakt</h2>
            {address && <p className="m-0">{address}</p>}
            {phone && <p className="m-0">Telefon: <a href={telHref(phone)} className="font-semibold" style={{ color: accent }}>{phone}</a></p>}
            {email && <p className="m-0">E-mail: {email}</p>}
            {address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${site.clinicName}, ${address}`)}`} target="_blank" rel="noreferrer" className="font-semibold" style={{ color: accent }}>Otvori u mapama →</a>}
          </div>
        </div>
      </section>

      {site.acceptsRequests && (
        <section id="termin" className="px-5 py-16">
          <div className="mx-auto flex max-w-3xl flex-col gap-4 rounded-[28px] bg-[#17313d] p-[clamp(1.5rem,4vw,2.75rem)]">
            <h2 data-reveal className="m-0 font-[family-name:var(--font-manrope)] text-3xl font-extrabold text-white">Zatražite termin</h2>
            <p className="m-0 text-[#c7d7dd]">Ostavite ime i telefon. Ordinacija vas zove da potvrdi termin.</p>
            <RequestForm slug={site.slug} tone={{ field: "rounded-xl border-0", button: "rounded-full bg-white text-[#17313d]", text: "text-white", error: "text-amber-200" }} />
          </div>
        </section>
      )}

      <footer className="border-t border-slate-100 px-5 py-7">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 text-sm text-slate-600">
          <span>© {site.clinicName}</span>
          <a href={MADE_WITH_MEDIVA_URL} className="text-inherit underline-offset-4 hover:underline">Sajt napravljen u Medivi</a>
        </div>
      </footer>
      <ContactDock phone={phone} viber={site.contact.viber} whatsapp={site.contact.whatsapp} requestHref={site.acceptsRequests ? "#termin" : null} accent={accent} />
    </div>
  );
}
