import { buildDemo } from "@/components/demo/data";

/** Fixed demo day for static product screens (a Wednesday). Screens never print absolute dates. */
export const SCREEN_DAY = "2026-12-02";
export const SCREEN_DATA = buildDemo(SCREEN_DAY);
