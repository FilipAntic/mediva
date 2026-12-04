import type { PublicSite } from "@/server/sites-api";
import { Brand, DentistAvatar, servicesCount, telHref } from "./site-parts";
import { GlassHeader } from "./site-motion";
import { Gallery } from "./gallery";
import { OpenNowBadge } from "./open-now-badge";
import { ContactDock } from "./contact-dock";
import { MADE_WITH_MEDIVA_URL } from "@/lib/site-seo";

import { RequestForm } from "./request-form";

/** Look "Topao": warm and friendly for families and children; soft ground, rounded shapes. */
export function TopaoSite({ site, priceListHref }: { site: PublicSite; priceListHref: string }) {
  const accent = site.colorHex;
  const { address, phone, email } = site.contact;
  return (
    <div className="bg-[#fff7f2] text-[#3a2a24] font-[family-name:var(--font-site-round)] text-[17px] leading-relaxed">
      <GlassHeader className="sticky">
      <div className="site-header-inner mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5">
        <Brand name={site.clinicName} logo={site.logo} className="text-[22px] font-black" style={{ color: accent }} />
        <nav aria-label="Sadržaj sajta" className="flex flex-wrap gap-x-6 gap-y-1 font-bold">
          {site.priceList && <a href="#t-usluge" className="text-[#3a2a24]">Šta radimo</a>}
          {site.dentists && <a href="#t-tim" className="text-[#3a2a24]">Ko smo</a>}
          <a href="#t-kontakt" className="text-[#3a2a24]">Kako do nas</a>
        </nav>
        {site.acceptsRequests && <a href="#t-termin" className="rounded-full px-5 py-2.5 font-extrabold text-white" style={{ background: accent }}>Javite nam se</a>}
      </div>
      </GlassHeader>

      <section className="mx-auto flex max-w-6xl flex-wrap items-center gap-9 px-5 pb-14 pt-4">
        <div className="flex min-w-0 flex-[1_1_400px] flex-col gap-5">
          <OpenNowBadge hours={site.openingHours} className="self-start bg-white text-[#3a2a24] shadow-sm" />
          <h1 className="site-rise m-0 text-[clamp(2.3rem,5vw,4rem)] font-black leading-[1.04] text-balance" style={{ "--rise-delay": "120ms" } as React.CSSProperties}>{site.clinicName}</h1>
          {site.about && <p className="site-rise m-0 max-w-[46ch] text-[19px] text-[#6b5249]" style={{ "--rise-delay": "260ms" } as React.CSSProperties}>{site.about}</p>}
          <div className="flex flex-wrap gap-3">
            {site.acceptsRequests && <a href="#t-termin" className="rounded-full px-6 py-3.5 font-extrabold text-white" style={{ background: accent }}>Zatražite termin</a>}
            {phone && <a href={telHref(phone)} className="rounded-full bg-white px-6 py-3.5 font-extrabold" style={{ color: accent }}>{phone}</a>}
          </div>
        </div>
        <div className="site-rise aspect-square min-w-0 max-w-full flex-[1_1_400px] overflow-hidden [border-radius:48%_52%_44%_56%/52%_44%_56%_48%]" style={{ "--rise-delay": "200ms" } as React.CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={site.coverPhoto ?? "/sites/topao.jpg"} alt="" className="site-kenburns block h-full w-full object-cover" />
        </div>
      </section>

      {site.priceList && site.priceList.length > 0 && (
        <section id="t-usluge" className="px-5 py-14">
          <div className="mx-auto flex max-w-6xl flex-col gap-6">
            <h2 data-reveal className="m-0 text-[clamp(1.75rem,3.2vw,2.5rem)] font-black">Šta radimo</h2>
            <ul className="m-0 grid list-none gap-4 p-0 [grid-template-columns:repeat(auto-fit,minmax(230px,1fr))]">
              {site.priceList.map((c, i) => (
                <li key={c.anchor} data-reveal style={{ "--reveal-delay": `${Math.min(i, 6) * 70}ms` } as React.CSSProperties}><a href={`${priceListHref}#${c.anchor}`} className={`site-lift flex h-full flex-col gap-1 rounded-[26px] p-6 text-inherit no-underline ${["bg-white", "bg-[#ffeadf]", "bg-[#fff1d9]"][i % 3]}`}>
                  <span className="text-[19px] font-extrabold">{c.name}</span>
                  <span className="text-[#6b5249]">{servicesCount(c.items.length)}</span>
                  {c.fromPrice && <span className="font-bold text-[#6b5249]">{c.fromPrice}</span>}
                </a></li>
              ))}
            </ul>
            <a href={priceListHref} className="self-start font-semibold underline underline-offset-4" style={{ color: accent }}>Ceo cenovnik →</a>
          </div>
        </section>
      )}

      <Gallery photos={site.gallery} title="Naša ordinacija" rounded="rounded-[26px]" headingClass="text-[clamp(1.75rem,3.2vw,2.5rem)] font-black" />

      {site.dentists && site.dentists.length > 0 && (
        <section id="t-tim" className="bg-[#ffeadf] px-5 py-14">
          <div className="mx-auto flex max-w-6xl flex-col gap-6">
            <h2 data-reveal className="m-0 text-[clamp(1.75rem,3.2vw,2.5rem)] font-black">Ko smo</h2>
            <ul className="m-0 grid list-none gap-6 p-0 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
              {site.dentists.map((d, i) => (
                <li key={d.name} data-reveal style={{ "--reveal-delay": `${Math.min(i, 6) * 70}ms` } as React.CSSProperties} className="flex flex-col items-center gap-3 text-center">
                  <DentistAvatar name={d.name} photo={d.photo} colorHex={accent} size={140} />
                  <span className="text-[19px] font-extrabold">{d.name}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section id="t-kontakt" className="px-5 py-14">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-5">
          {site.hours && (
            <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-2.5 rounded-[28px] bg-white p-7">
              <h2 data-reveal className="m-0 text-2xl font-black">Kada radimo</h2>
              {site.hours.map((h) => (
                <div key={h.days} className="flex justify-between gap-3 tabular-nums"><span>{h.days}</span><strong className="font-extrabold">{h.time}</strong></div>
              ))}
            </div>
          )}
          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-2 rounded-[28px] bg-white p-7">
            <h2 data-reveal className="m-0 text-2xl font-black">Kako do nas</h2>
            {address && <p className="m-0">{address}</p>}
            <p className="m-0 text-[#6b5249]">{[phone, email].filter(Boolean).join(" · ")}</p>
            {address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${site.clinicName}, ${address}`)}`} target="_blank" rel="noreferrer" className="font-extrabold" style={{ color: accent }}>Otvori u mapama →</a>}
          </div>
        </div>
      </section>

      {site.acceptsRequests && (
        <section id="t-termin" className="px-5 pb-16">
          <div className="mx-auto flex max-w-4xl flex-col gap-4 rounded-[36px] p-[clamp(1.5rem,4vw,2.75rem)] text-white" style={{ background: accent }}>
            <h2 data-reveal className="m-0 text-[clamp(1.75rem,3.2vw,2.4rem)] font-black text-white">Javite nam se</h2>
            <p className="m-0 text-white/90">Ostavite ime i broj telefona, a mi vas zovemo da zajedno izaberemo termin.</p>
            <RequestForm slug={site.slug} tone={{ field: "rounded-full border-0", button: "rounded-full bg-white text-[#3a2a24]", text: "text-white", error: "text-amber-100" }} />
          </div>
        </section>
      )}

      <footer className="px-5 pb-8">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 text-[15px] text-[#6b5249]">
          <span>{site.clinicName}</span>
          <a href={MADE_WITH_MEDIVA_URL} className="text-inherit underline-offset-4 hover:underline">Sajt napravljen u Medivi</a>
        </div>
      </footer>
      <ContactDock phone={phone} viber={site.contact.viber} whatsapp={site.contact.whatsapp} requestHref={site.acceptsRequests ? "#t-termin" : null} accent={accent} />
    </div>
  );
}
