"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

/**
 * Clinic photos: a swipeable strip on phones, a grid on larger screens. A tap opens a full-screen view
 * (native dialog: Esc closes, focus stays inside) where photos swipe or step with the arrows.
 */
export function Gallery({ photos, title, rounded, headingClass }: { photos: string[]; title: string; rounded: string; headingClass: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  if (photos.length === 0) return null;

  const scrollTo = (i: number, behavior: ScrollBehavior) => {
    const track = trackRef.current;
    if (!track) return;
    const next = (i + photos.length) % photos.length;
    track.scrollTo({ left: next * track.clientWidth, behavior });
    setIndex(next);
  };
  const open = (i: number) => {
    dialogRef.current?.showModal();
    requestAnimationFrame(() => scrollTo(i, "instant"));
  };

  return (
    <section className="py-14">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <h2 data-reveal className={`m-0 px-5 ${headingClass}`}>{title}</h2>
        <ul className="m-0 flex snap-x snap-mandatory list-none gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:grid sm:overflow-visible sm:[grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
          {photos.map((src, i) => (
            <li key={src} data-reveal style={{ "--reveal-delay": `${Math.min(i, 5) * 80}ms` } as React.CSSProperties} className="w-[78%] shrink-0 snap-center sm:w-auto">
              <button type="button" onClick={() => open(i)} className={`group block w-full cursor-zoom-in overflow-hidden p-0 ${rounded}`} aria-label={`Otvori fotografiju ${i + 1} od ${photos.length}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" loading="lazy" className="block aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <dialog ref={dialogRef} aria-label={title} className="m-0 h-dvh max-h-none w-screen max-w-none bg-black/95 p-0 text-white backdrop:bg-black/80">
        <div ref={trackRef} onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]">
          {photos.map((src) => (
            <div key={src} className="flex h-full w-screen shrink-0 snap-center items-center justify-center p-4 sm:p-12">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="max-h-full max-w-full object-contain" />
            </div>
          ))}
        </div>
        <span className="absolute left-5 top-5 text-sm tabular-nums text-white/80">{index + 1} / {photos.length}</span>
        <button type="button" onClick={() => dialogRef.current?.close()} aria-label="Zatvori" className="absolute right-4 top-4 rounded-full bg-white/10 p-2.5 hover:bg-white/20"><X className="size-5" /></button>
        {photos.length > 1 && (
          <>
            <button type="button" onClick={() => scrollTo(index - 1, "smooth")} aria-label="Prethodna" className="absolute left-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-3 hover:bg-white/20 sm:block"><ChevronLeft className="size-6" /></button>
            <button type="button" onClick={() => scrollTo(index + 1, "smooth")} aria-label="Sledeća" className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-3 hover:bg-white/20 sm:block"><ChevronRight className="size-6" /></button>
          </>
        )}
      </dialog>
    </section>
  );
}
