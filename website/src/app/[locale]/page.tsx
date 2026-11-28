import { setRequestLocale } from "next-intl/server";

// Phase 1 placeholder — replaced by the full homepage in Phase 2.
export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as "sr" | "en");
  return <div className="container-page py-24"><h1 className="text-5xl font-bold">MEDORA</h1></div>;
}
