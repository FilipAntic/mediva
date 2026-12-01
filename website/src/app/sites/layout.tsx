import type { Metadata } from "next";
import { inter, manrope } from "../fonts";
import { nunito, sourceSans, sourceSerif } from "./fonts";
import "../globals.css";
import "./sites.css";

export const metadata: Metadata = { robots: process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true" ? undefined : { index: false, follow: false } };

/** Root layout for clinic sites: the clinic's own page, without MEDORA's navigation or locale routing. */
export default function SitesLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sr-Latn" className={`${inter.variable} ${manrope.variable} ${sourceSerif.variable} ${sourceSans.variable} ${nunito.variable}`}>
      <body className="m-0 antialiased">{children}</body>
    </html>
  );
}
