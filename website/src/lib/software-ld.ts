import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { MODULES, type ModuleKey } from "@/content/modules";
import { PUBLIC_PLANS, type PlanKey } from "@/content/plans";
import { planOffersLd, softwareLd } from "./structured-data";

/** Modules a dental clinic can use today; the laboratory has its own page and description. */
export function availableDentalModuleKeys(): ModuleKey[] {
  return MODULES.filter((m) => m.status === "available" && m.key !== "laboratory").map((m) => m.key);
}

/**
 * SoftwareApplication markup with the localized plan names and prices (and, for clinics, the available modules).
 * Laboratories pay the same prices as clinics.
 */
export async function productLd(opts: { locale: Locale; description: string; audience: "dental" | "laboratory" }) {
  const modules = await getTranslations({ locale: opts.locale, namespace: "modules" });
  const pricing = await getTranslations({ locale: opts.locale, namespace: "pricing" });
  const offers = planOffersLd(PUBLIC_PLANS.map((p) => ({ ...p, name: `Mediva ${pricing(`plans.${p.key satisfies PlanKey}.name`)}` })));
  const featureList = opts.audience === "dental" ? availableDentalModuleKeys().map((key) => modules(`${key}.name`)) : undefined;
  return softwareLd({ locale: opts.locale, description: opts.description, audience: opts.audience, featureList, offers });
}
