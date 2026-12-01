/** Plain helpers shared by the three clinic-site looks (server-rendered). */

const TITLES = new Set(["dr", "stom", "spec", "prof", "mr", "doc", "prim"]);

/** "dr stom. Jelena Marković" → "JM": professional titles are skipped, then the first letters of up to two names. */
export function initialsOf(name: string): string {
  const words = name.split(/\s+/).filter((w) => w && !TITLES.has(w.replace(/\.$/, "").toLowerCase()));
  return words.slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

/** The dentist's photo, or their initials on the clinic colour when there is none. */
export function DentistAvatar({ name, photo, colorHex, size = 72, square = false }: { name: string; photo: string | null; colorHex: string; size?: number; square?: boolean }) {
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo} alt={name} loading="lazy" className={`shrink-0 object-cover ${square ? "" : "rounded-full"}`} style={{ width: size, height: size }} />;
  }
  return <Initials name={name} colorHex={colorHex} size={size} />;
}

/** Initials on the clinic colour (no photo uploaded). */
export function Initials({ name, colorHex, size = 72 }: { name: string; colorHex: string; size?: number }) {
  const initials = initialsOf(name);
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full font-bold text-white" style={{ width: size, height: size, background: colorHex, fontSize: size / 2.8 }}>
      {initials}
    </span>
  );
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^+0-9]/g, "")}`;

/** "Ordinacija": the clinic's photos in a simple grid (only when the clinic has photos). */
export function Gallery({ photos, title, rounded, headingClass }: { photos: string[]; title: string; rounded: string; headingClass: string }) {
  if (photos.length === 0) return null;
  return (
    <section className="px-5 py-14">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <h2 className={`m-0 ${headingClass}`}>{title}</h2>
        <ul className="m-0 grid list-none gap-4 p-0 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
          {photos.map((src) => (
            <li key={src}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" loading="lazy" className={`block aspect-[4/3] w-full object-cover ${rounded}`} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** "3 usluge" / "5 usluga" (Serbian plural). */
export function servicesCount(n: number): string {
  const lastTwo = n % 100;
  const last = n % 10;
  const isFew = last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14);
  return `${n} ${isFew ? "usluge" : "usluga"}`;
}
