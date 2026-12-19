import { OG_SIZE, renderOgImage } from "@/lib/og-image";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Mediva";

const COPY = {
  sr: { tagline: "Zdravstvo, pametno povezano.", sub: "Softver za stomatoloske ordinacije" },
  en: { tagline: "Healthcare, connected intelligently.", sub: "Dental practice management software" },
};

export default async function OgImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return renderOgImage(COPY[locale === "en" ? "en" : "sr"]);
}
