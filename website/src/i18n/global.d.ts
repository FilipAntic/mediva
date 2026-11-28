import type messages from "../../messages/sr.json";
import type { routing } from "./routing";

// Type-safe message keys and locales (Serbian is the reference catalog; tests check that English matches).
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
  }
}
