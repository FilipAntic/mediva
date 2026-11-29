import { buildDemo } from "@/components/demo/data";

/** Fixed demo day for static product screens (a Tuesday — the busiest demo day). Screens never print absolute dates. */
export const SCREEN_DAY = "2026-12-01";
export const SCREEN_DATA = buildDemo(SCREEN_DAY);
