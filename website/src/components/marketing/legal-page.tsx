import { Fragment } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { formatDate } from "@/lib/format";
import { CONTACT_EMAIL, OPERATOR } from "@/lib/site";
import { PageHero } from "./blocks";

/** Date of the last substantive change of the legal texts (update when the texts change). */
export const LEGAL_UPDATED = new Date("2026-11-29T12:00:00Z");

export async function LegalPage({ kind }: { kind: "privacy" | "terms" }) {
  const t = await getTranslations("legal");
  const footer = await getTranslations("footer");
  const locale = await getLocale();
  const sections = t.raw(`${kind}.sections`) as { title: string; body: string }[];
  const fields = (["name", "address", "registrationNo", "taxId"] as const).filter((k) => OPERATOR[k]);
  return (
    <>
      <PageHero title={t(`${kind}.title`)} lead={t(`${kind}.lead`)} crumbs={[{ name: footer(kind), href: kind === "privacy" ? "/privacy" : "/terms" }]} />
      <div className="container-page pb-24">
        <div className="max-w-3xl">
          <p className="text-sm text-muted">{t("updated", { date: formatDate(locale, LEGAL_UPDATED) })}</p>
          <div className="mt-10 space-y-10">
            {sections.map((s, i) => (
              <section key={s.title} aria-labelledby={`s${i}`}>
                <h2 id={`s${i}`} className="text-xl font-bold">{s.title}</h2>
                <p className="mt-3 leading-relaxed text-muted">{s.body}</p>
              </section>
            ))}
            {kind === "privacy" && (
              <section aria-labelledby="operator" className="rounded-card border border-line bg-canvas p-6">
                <h2 id="operator" className="text-xl font-bold">{t("operatorTitle")}</h2>
                {fields.length ? (
                  <dl className="mt-3 grid grid-cols-[9rem_1fr] gap-y-1 text-sm">
                    {fields.map((k) => (<Fragment key={k}><dt className="text-muted">{t(`operatorFields.${k}`)}</dt><dd>{OPERATOR[k]}</dd></Fragment>))}
                    {CONTACT_EMAIL && <><dt className="text-muted">{t("operatorFields.email")}</dt><dd><a className="text-teal-ink underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></dd></>}
                  </dl>
                ) : <p className="mt-3 text-sm text-muted">{t("operatorMissing")}</p>}
              </section>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
