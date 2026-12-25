import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { PUBLIC_PLANS } from "@/content/plans";
import { relatedLinkHref } from "@/content/related-links";
import { Section, SectionHeading } from "@/components/ui/section";

type ComparisonRow = { label: string; free: string; pro: string };

const LINK_CLASS = "mt-5 inline-flex items-center gap-1.5 font-semibold text-teal-ink hover:underline";

/** Home page: Free and Pro side by side, and what switching from another program looks like. */
export async function PlanComparisonSection() {
  const t = await getTranslations("home.plans");
  const locale = (await getLocale()) as Locale;
  const currency = new Intl.NumberFormat(locale === "sr" ? "sr-Latn-RS" : "en", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const monthlyPrice = (key: "free" | "pro") => currency.format(PUBLIC_PLANS.find((plan) => plan.key === key)?.priceMonthlyEur ?? 0);
  const rows: ComparisonRow[] = [{ label: t("price"), free: monthlyPrice("free"), pro: monthlyPrice("pro") }, ...(t.raw("rows") as ComparisonRow[])];
  // The guide exists only in Serbian; English visitors go to the contact page.
  const migrationHref = relatedLinkHref({ article: "data-migration" }, locale) ?? "/contact";
  return (
    <Section tone="white" id="paketi">
      <SectionHeading title={t("title")} lead={t("lead")} />
      <div className="mt-10 grid gap-8 lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <div>
          <div className="overflow-hidden rounded-card border border-line">
            <table className="w-full table-fixed border-collapse text-left text-sm md:text-[0.9375rem]">
              <thead className="bg-clinical/60">
                <tr>
                  <th scope="col" className="w-[36%] md:w-[44%] px-2.5 py-3 font-semibold md:px-5">{t("feature")}</th>
                  <th scope="col" className="px-2.5 py-3 font-bold md:px-5">Free</th>
                  <th scope="col" className="px-2.5 py-3 font-bold md:px-5">Pro</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label} className="border-t border-line align-top">
                    <th scope="row" className="px-2.5 py-3 font-medium text-ink md:px-5">{row.label}</th>
                    <td className="px-2.5 py-3 text-muted md:px-5">{row.free}</td>
                    <td className="px-2.5 py-3 font-medium text-ink md:px-5">{row.pro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Link href="/pricing" className={LINK_CLASS}>{t("allPlans")} <ArrowRight className="size-4" aria-hidden /></Link>
        </div>
        <div className="rounded-card border border-line bg-canvas p-6">
          <h3 className="text-xl font-bold">{t("migration.title")}</h3>
          <p className="mt-3 leading-relaxed text-muted">{t("migration.body")}</p>
          <Link href={migrationHref} className={LINK_CLASS}>{t("migration.link")} <ArrowRight className="size-4" aria-hidden /></Link>
        </div>
      </div>
    </Section>
  );
}
