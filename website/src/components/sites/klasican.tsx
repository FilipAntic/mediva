import type { PublicSite } from "@/server/sites-api";
import { Brand, DentistAvatar, servicesCount, telHref } from "./site-parts";
import { GlassHeader } from "./site-motion";
import { Gallery } from "./gallery";
import { OpenNowBadge } from "./open-now-badge";
import { ContactDock } from "./contact-dock";
import { MADE_WITH_MEDIVA_URL } from "@/lib/site-seo";

import { RequestForm } from "./request-form";

/** Look "Klasičan": structured and serious; information bar, serif headings, list-style services with prices. */
export function KlasicanSite({ site, priceListHref }: { site: PublicSite; priceListHref: string }) {
  const accent = site.colorHex;
  const { address, phone, email } = site.contact;
  const firstHours = site.hours?.[0];
  return (
    <div className="bg-white text-[#1c2533] font-[family-name:var(--font-site-sans)] text-[17px] leading-relaxed">
      <div className="text-sm text-white" style={{ background: accent }}>
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-6 gap-y-1 px-5 py-2">
          <span>{firstHours ? `${firstHours.days}: ${firstHours.time}` : site.clinicName}</span>
          <span>{[address, phone].filter(Boolean).join(" · ")}</span>
        </div>
      </div>

      <GlassHeader className="sticky border-b border-slate-200 bg-white">
        <div className="site-header-inner mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-7 gap-y-3 px-5 py-5">
          <Brand name={site.clinicName} logo={site.logo} className="font-[family-name:var(--font-site-serif)] text-2xl font-bold" style={{ color: accent }} />
          <nav aria-label="Sadržaj sajta" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] font-semibold">
            {site.priceList && <a href="#k-usluge" className="text-[#1c2533]">Usluge</a>}
            {site.dentists && <a href="#k-tim" className="text-[#1c2533]">Stomatolozi</a>}
            <a href="#k-kontakt" className="text-[#1c2533]">Kontakt</a>
            {site.acceptsRequests && <a href="#k-termin" className="rounded-md px-4 py-2.5 text-white" style={{ background: accent }}>Zatražite termin</a>}
          </nav>
        </div>
      </GlassHeader>

      <section>
        <div className="h-[clamp(300px,48vw,620px)] overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={site.coverPhoto ?? "/sites/klasican.jpg"} alt="" className="site-kenburns block h-full w-full object-cover" />
        </div>
        <div className="mx-auto max-w-6xl px-5">
          <div className="relative -mt-[clamp(3rem,9vw,8rem)] flex max-w-2xl flex-col gap-4 border-t-4 border-[#b08d57] bg-white p-[clamp(1.4rem,3.5vw,2.5rem)] site-rise shadow-[0_18px_40px_-24px_rgba(29,53,87,0.45)]" style={{ "--rise-delay": "200ms" } as React.CSSProperties}>
            <OpenNowBadge hours={site.openingHours} className="self-start bg-slate-100 text-slate-700" />
            <h1 className="m-0 font-[family-name:var(--font-site-serif)] text-[clamp(1.9rem,3.8vw,2.9rem)] font-bold leading-tight text-balance" style={{ color: accent }}>{site.clinicName}</h1>
            {site.about && <p className="m-0 text-slate-600">{site.about}</p>}
            <div className="flex flex-wrap gap-3">
              {site.acceptsRequests && <a href="#k-termin" className="rounded-md px-5 py-3 font-bold text-white" style={{ background: accent }}>Zatražite termin</a>}
              {phone && <a href={telHref(phone)} className="rounded-md border px-5 py-3 font-bold" style={{ borderColor: accent, color: accent }}>Pozovite {phone}</a>}
            </div>
          </div>
        </div>
      </section>

      {site.priceList && site.priceList.length > 0 && (
        <section id="k-usluge" className="px-5 pb-14 pt-16">
          <div className="mx-auto flex max-w-6xl flex-wrap gap-x-14 gap-y-8">
            <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-3">
              <h2 data-reveal className="m-0 font-[family-name:var(--font-site-serif)] text-[2rem] font-bold" style={{ color: accent }}>Usluge{site.priceList.some((c) => c.fromPrice) ? " i cene" : ""}</h2>
              <a href={priceListHref} className="self-start font-semibold underline underline-offset-4" style={{ color: accent }}>Ceo cenovnik →</a>
              {site.priceList.some((c) => c.fromPrice) && <p className="m-0 text-slate-600">Cene su okvirne. Tačan iznos dobijate posle pregleda, pre početka lečenja.</p>}
            </div>
            <ul className="m-0 flex min-w-0 flex-[2_1_520px] list-none flex-col p-0">
              {site.priceList.map((c, i) => (
                <li key={c.anchor} data-reveal style={{ "--reveal-delay": `${Math.min(i, 6) * 70}ms` } as React.CSSProperties} className="border-b border-slate-200"><a href={`${priceListHref}#${c.anchor}`} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-4 text-inherit no-underline">
                  <span><span className="font-bold">{c.name}</span> <span className="text-slate-500">· {servicesCount(c.items.length)}</span></span>
                  {c.fromPrice && <span className="whitespace-nowrap font-bold tabular-nums" style={{ color: accent }}>{c.fromPrice}</span>}
                </a></li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <Gallery photos={site.gallery} title="Ordinacija" rounded="" headingClass="font-[family-name:var(--font-site-serif)] text-[2rem] font-bold" />

      {site.dentists && site.dentists.length > 0 && (
        <section id="k-tim" className="bg-[#f4f6f9] px-5 py-16">
          <div className="mx-auto flex max-w-6xl flex-col gap-7">
            <h2 data-reveal className="m-0 font-[family-name:var(--font-site-serif)] text-[2rem] font-bold" style={{ color: accent }}>Naši stomatolozi</h2>
            <ul className="m-0 grid list-none gap-5 p-0 [grid-template-columns:repeat(auto-fit,minmax(280px,1fr))]">
              {site.dentists.map((d, i) => (
                <li key={d.name} data-reveal style={{ "--reveal-delay": `${Math.min(i, 6) * 70}ms` } as React.CSSProperties} className="flex items-center gap-4 border border-slate-200 bg-white p-4">
                  <DentistAvatar name={d.name} photo={d.photo} colorHex={accent} size={88} square />
                  <span className="font-[family-name:var(--font-site-serif)] text-xl font-bold">{d.name}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section id="k-kontakt" className="px-5 py-16">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-14 gap-y-8">
          {site.hours && (
            <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3">
              <h2 data-reveal className="m-0 font-[family-name:var(--font-site-serif)] text-3xl font-bold" style={{ color: accent }}>Radno vreme</h2>
              {site.hours.map((h) => (
                <div key={h.days} className="flex justify-between gap-3 border-b border-dotted border-slate-300 pb-2 tabular-nums"><span>{h.days}</span><strong>{h.time}</strong></div>
              ))}
            </div>
          )}
          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-2.5">
            <h2 data-reveal className="m-0 font-[family-name:var(--font-site-serif)] text-3xl font-bold" style={{ color: accent }}>Adresa i kontakt</h2>
            {address && <p className="m-0">{address}</p>}
            <p className="m-0">{[phone, email].filter(Boolean).join(" · ")}</p>
            {address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${site.clinicName}, ${address}`)}`} target="_blank" rel="noreferrer" className="font-bold" style={{ color: accent }}>Otvori u mapama →</a>}
          </div>
        </div>
      </section>

      {site.acceptsRequests && (
        <section id="k-termin" className="px-5 py-14 text-white" style={{ background: accent }}>
          <div className="mx-auto flex max-w-6xl flex-col gap-5">
            <div>
              <h2 data-reveal className="m-0 font-[family-name:var(--font-site-serif)] text-3xl font-bold text-white">Zatražite termin</h2>
              <p className="m-0 mt-1 text-white/85">Ordinacija vas zove da potvrdi dan i vreme.</p>
            </div>
            <RequestForm slug={site.slug} tone={{ field: "rounded border-0", button: "rounded bg-[#b08d57] text-[#14243b]", text: "text-white", error: "text-amber-100" }} />
          </div>
        </section>
      )}

      <footer className="px-5 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 text-sm text-slate-600">
          <span>© {site.clinicName}</span>
          <a href={MADE_WITH_MEDIVA_URL} className="text-inherit underline-offset-4 hover:underline">Sajt napravljen u Medivi</a>
        </div>
      </footer>
      <ContactDock phone={phone} viber={site.contact.viber} whatsapp={site.contact.whatsapp} requestHref={site.acceptsRequests ? "#k-termin" : null} accent={accent} />
    </div>
  );
}
