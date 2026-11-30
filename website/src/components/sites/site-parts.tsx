/** Plain helpers shared by the three clinic-site looks (server-rendered). */

const TITLES = new Set(["dr", "stom", "spec", "prof", "mr", "doc", "prim"]);

/** "dr stom. Jelena Marković" → "JM": professional titles are skipped, then the first letters of up to two names. */
export function initialsOf(name: string): string {
  const words = name.split(/\s+/).filter((w) => w && !TITLES.has(w.replace(/\.$/, "").toLowerCase()));
  return words.slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

/** Dentists have no photos yet: their initials on the clinic colour. */
export function Initials({ name, colorHex, size = 72 }: { name: string; colorHex: string; size?: number }) {
  const initials = initialsOf(name);
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full font-bold text-white" style={{ width: size, height: size, background: colorHex, fontSize: size / 2.8 }}>
      {initials}
    </span>
  );
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^+0-9]/g, "")}`;
