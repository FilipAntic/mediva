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
/** "3 usluge" / "5 usluga" (Serbian plural). */
export function servicesCount(n: number): string {
  const lastTwo = n % 100;
  const last = n % 10;
  const isFew = last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14);
  return `${n} ${isFew ? "usluge" : "usluga"}`;
}

/** The clinic's logo (on a light chip so any logo reads on any background), or its name. */
export function Brand({ name, logo, className, style }: { name: string; logo: string | null; className: string; style?: React.CSSProperties }) {
  if (logo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logo} alt={name} className="block h-11 w-auto max-w-[180px] rounded-lg bg-white/90 object-contain px-2 py-1" />;
  }
  return <span className={className} style={style}>{name}</span>;
}
