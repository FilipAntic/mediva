"use client";

import { useState } from "react";
import { CalendarCheck, MessageCircle, Phone, X } from "lucide-react";
import { telHref } from "./site-parts";

const VIBER = "#7360f2";
const WHATSAPP = "#25d366";

interface DockAction { key: string; label: string; href: string; color: string; icon: React.ReactNode; external?: boolean }

/** Plain links only (tel:, viber://, wa.me): no chat widgets, no third-party scripts, no cookies. */
function actionsFor({ phone, viber, whatsapp, requestHref, accent }: ContactDockProps): DockAction[] {
  const actions: DockAction[] = [];
  if (phone) actions.push({ key: "call", label: "Pozovite", href: telHref(phone), color: accent, icon: <Phone className="size-5" aria-hidden /> });
  if (viber) actions.push({ key: "viber", label: "Viber", href: `viber://chat?number=%2B${viber}`, color: VIBER, icon: <MessageCircle className="size-5" aria-hidden /> });
  if (whatsapp) actions.push({ key: "whatsapp", label: "WhatsApp", href: `https://wa.me/${whatsapp}`, color: WHATSAPP, icon: <MessageCircle className="size-5" aria-hidden />, external: true });
  if (requestHref) actions.push({ key: "request", label: "Termin", href: requestHref, color: accent, icon: <CalendarCheck className="size-5" aria-hidden /> });
  return actions;
}

interface ContactDockProps { phone: string | null; viber: string | null; whatsapp: string | null; requestHref: string | null; accent: string }

/** Phones: a bar along the bottom edge. Larger screens: a floating bubble that opens the same choices. */
export function ContactDock(props: ContactDockProps) {
  const [isOpen, setIsOpen] = useState(false);
  const actions = actionsFor(props);
  if (actions.length === 0) return null;
  const linkProps = (a: DockAction) => (a.external ? { target: "_blank", rel: "noreferrer" } : {});

  return (
    <>
      <div className="h-[76px] md:hidden" aria-hidden />
      <nav aria-label="Brzi kontakt" className="fixed inset-x-0 bottom-0 z-50 border-t border-black/5 bg-white/85 px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl md:hidden">
        <ul className="m-0 grid list-none gap-1 p-0" style={{ gridTemplateColumns: `repeat(${actions.length}, minmax(0, 1fr))` }}>
          {actions.map((a) => (
            <li key={a.key}>
              <a href={a.href} {...linkProps(a)} className="flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[12px] font-semibold no-underline active:bg-black/5" style={{ color: a.color }}>
                {a.icon}{a.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="fixed bottom-6 right-6 z-50 hidden flex-col items-end gap-3 md:flex">
        {isOpen && (
          <ul className="m-0 flex list-none flex-col items-end gap-2 p-0">
            {actions.map((a, i) => (
              <li key={a.key} className="site-dock-item" style={{ "--rise-delay": `${(actions.length - 1 - i) * 45}ms` } as React.CSSProperties}>
                <a href={a.href} {...linkProps(a)} className="flex items-center gap-2.5 rounded-full py-2.5 pl-4 pr-5 font-semibold text-white no-underline shadow-lg transition-transform hover:-translate-x-1" style={{ background: a.color }}>
                  {a.icon}{a.label}
                </a>
              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick={() => setIsOpen((v) => !v)} aria-expanded={isOpen} aria-label={isOpen ? "Zatvori kontakt opcije" : "Kontaktirajte nas"}
          className="flex size-16 items-center justify-center rounded-full text-white shadow-[0_18px_40px_-12px_rgba(0,0,0,.45)] transition-transform hover:scale-105"
          style={{ background: props.viber && !props.whatsapp ? VIBER : props.whatsapp ? WHATSAPP : props.accent }}>
          {isOpen ? <X className="size-7" aria-hidden /> : <MessageCircle className="size-7" aria-hidden />}
          {!isOpen && <span className="absolute inline-flex size-16 animate-ping rounded-full opacity-20 motion-reduce:hidden" style={{ background: "currentColor" }} aria-hidden />}
        </button>
      </div>
    </>
  );
}
