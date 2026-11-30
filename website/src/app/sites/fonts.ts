import { Nunito, Source_Sans_3, Source_Serif_4 } from "next/font/google";

// Faces for the clinic-site looks (Svetao uses the marketing site's Inter + Manrope). latin-ext for Serbian.
export const sourceSerif = Source_Serif_4({ subsets: ["latin", "latin-ext"], variable: "--font-site-serif", display: "swap", weight: ["600", "700"] });
export const sourceSans = Source_Sans_3({ subsets: ["latin", "latin-ext"], variable: "--font-site-sans", display: "swap", weight: ["400", "600", "700"] });
export const nunito = Nunito({ subsets: ["latin", "latin-ext"], variable: "--font-site-round", display: "swap", weight: ["500", "700", "800", "900"] });
