"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { HAS_PUBLIC_PRICES, PLANS } from "@/content/pricing";
import { cn } from "@/lib/utils";

/** Data-driven plans. The monthly/annual toggle only appears once real prices exist (see content/pricing.ts). */
export function PricingPlans() {
  const t = useTranslations("pricing");
  const format = useFormatter();
  const [period, setPeriod] = useState<"monthly" | "annual">("monthly");
  return (
    <div>
      {HAS_PUBLIC_PRICES && (
        <div role="radiogroup" aria-label={t("billing.label")} className="mx-auto mb-10 flex w-fit rounded-full border border-line bg-white p-1">
          {(["monthly", "annual"] as const).map((p) => (
            <button key={p} type="button" role="radio" aria-checked={period === p} onClick={() => setPeriod(p)}
              className={cn("rounded-full px-5 py-2 text-sm font-semibold", period === p ? "bg-navy text-white" : "text-muted hover:text-ink")}>{t(`billing.${p}`)}</button>
          ))}
        </div>
      )}
      <ul className="grid gap-5 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const features = t.raw(`plans.${plan.key}.features`) as string[];
          return (
            <li key={plan.key} className={cn("relative flex flex-col rounded-panel border p-7", plan.highlighted ? "border-navy bg-navy text-on-navy shadow-product" : "border-line bg-white")}>
              <span className={cn("w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold", plan.available ? (plan.highlighted ? "bg-teal-300/15 text-teal-300" : "bg-teal-50 text-teal-ink") : "bg-canvas text-muted ring-1 ring-line")}>
                {t(`plans.${plan.key}.badge`)}
              </span>
              <h3 className={cn("mt-5 text-2xl font-bold", plan.highlighted && "text-white")}>{t(`plans.${plan.key}.name`)}</h3>
              <p className={cn("mt-1 text-sm", plan.highlighted ? "text-on-navy-muted" : "text-muted")}>{t(`plans.${plan.key}.tagline`)}</p>
              <p className={cn("mt-6 font-display text-2xl font-bold", plan.highlighted ? "text-white" : "text-ink")}>
                {plan.price ? format.number(plan.price[period], { style: "currency", currency: "RSD", maximumFractionDigits: 0 }) : t(`plans.${plan.key}.price`)}
              </p>
              <ul className="mt-6 flex-1 space-y-3">
                {features.map((f) => (
                  <li key={f} className="flex gap-2.5 text-[0.9375rem]">
                    <Check className={cn("mt-0.5 size-4 shrink-0", plan.highlighted ? "text-teal-300" : "text-teal-ink")} aria-hidden />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Link href={plan.cta} className={buttonVariants({ variant: plan.highlighted ? "light" : "secondary", className: "mt-8 w-full" })}>
                {t(`plans.${plan.key}.cta`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
