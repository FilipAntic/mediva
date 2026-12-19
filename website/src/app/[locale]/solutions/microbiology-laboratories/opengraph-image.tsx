import { OG_SIZE, renderOgImage } from "@/lib/og-image";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Mediva";

const COPY = {
  sr: { tagline: "Od uzorka do nalaza.", sub: "Softver za mikrobioloske laboratorije" },
  en: { tagline: "From sample to result.", sub: "Software for microbiology laboratories" },
};

export default async function OgImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return renderOgImage(COPY[locale === "en" ? "en" : "sr"]);
}
