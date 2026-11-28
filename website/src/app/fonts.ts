import { Inter, Manrope } from "next/font/google";

// latin-ext covers Serbian Latin (č, ć, š, ž, đ). Self-hosted by next/font at build time.
export const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });
export const manrope = Manrope({ subsets: ["latin", "latin-ext"], variable: "--font-manrope", display: "swap", weight: ["500", "600", "700", "800"] });
