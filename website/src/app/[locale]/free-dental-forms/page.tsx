import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Download } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { faqLd } from "@/lib/structured-data";
import { START_FREE_HREF } from "@/content/plans";
import { FORM_TEMPLATES, FORM_TEMPLATES_PAGE as page, FORM_TEMPLATES_PATHNAME, FORM_TEMPLATES_ZIP, formTemplateHref, type FormTemplate } from "@/content/form-templates";
import { DownloadLink, TrackedDemoLink, TrackedSignupLink } from "@/components/analytics/tracked-links";
import { JsonLd } from "@/components/seo/json-ld";
import { FormPreview } from "@/components/marketing/form-preview";
import { PageHero } from "@/components/marketing/blocks";
import { RelatedLinks } from "@/components/marketing/related-links";
import { Faq } from "@/components/marketing/faq";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/section";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/free-dental-forms">;

/** The forms are in Serbian, so the page exists only in Serbian. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  if (locale !== "sr") return {};
  return pageMetadata({ locale, href: FORM_TEMPLATES_PATHNAME, hrefFor: { sr: FORM_TEMPLATES_PATHNAME }, title: page.meta.title, description: page.meta.description, absoluteTitle: true });
}

function FormDownloads({ form }: { form: FormTemplate }) {
  const buttonClass = cn(buttonVariants({ variant: "secondary", size: "sm" }), "px-3");
  return (
    <>
      <DownloadLink href={formTemplateHref(form.file, "docx")} form={form.file} format="docx" className={buttonClass}><Download aria-hidden />Word<span className="sr-only">: {form.title}</span></DownloadLink>
      <DownloadLink href={formTemplateHref(form.file, "pdf")} form={form.file} format="pdf" className={buttonClass}><Download aria-hidden />PDF<span className="sr-only">: {form.title}</span></DownloadLink>
    </>
  );
}

function FormCard({ form }: { form: FormTemplate }) {
  return (
    <li className="flex flex-col rounded-card border border-line bg-white p-6">
      <p className="text-sm text-muted">{form.pageCount === 1 ? "1 strana" : `${form.pageCount} strane`} · Word i PDF</p>
      <h3 className="mt-2 text-xl font-bold">{form.title}</h3>
      <p className="mt-2 flex-1 text-[0.9375rem] leading-relaxed text-muted">{form.description}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <FormPreview form={form}><FormDownloads form={form} /></FormPreview>
        <FormDownloads form={form} />
      </div>
      <p className="mt-5 border-t border-line pt-4 text-sm text-muted">
        {form.inMediva} → <TrackedDemoLink placement={`card_${form.file}`} className="font-semibold text-teal-ink underline-offset-4 hover:underline">{page.list.demoLink}</TrackedDemoLink>
      </p>
    </li>
  );
}

export default async function FreeDentalFormsPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  if (locale !== "sr") notFound();
  setRequestLocale(locale);
  return (
    <>
      <JsonLd data={faqLd(page.faq)} />
      <PageHero title={page.hero.title} lead={page.hero.lead} crumbs={[{ name: page.name, href: FORM_TEMPLATES_PATHNAME }]}>
        <DownloadLink href={FORM_TEMPLATES_ZIP} form="svi-obrasci" format="zip" className={buttonVariants({ size: "lg", className: "h-auto min-h-12 whitespace-normal py-2 text-center" })}><Download aria-hidden />{page.hero.downloadAll}</DownloadLink>
        <a href="#obrasci" className={buttonVariants({ variant: "secondary", size: "lg" })}>{page.hero.browse}</a>
      </PageHero>
      <Section id="obrasci" className="py-14 md:py-20">
        <SectionHeading title={page.list.title} lead={page.list.lead} />
        <ul className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {FORM_TEMPLATES.map((form) => <FormCard key={form.file} form={form} />)}
        </ul>
      </Section>
      <Section tone="canvas" className="py-14 md:py-20">
        <SectionHeading title={page.bridge.title} lead={page.bridge.body} />
        <div className="mt-8 flex flex-wrap gap-3">
          <TrackedDemoLink placement="bridge" className={buttonVariants({ variant: "secondary", size: "lg" })}>{page.bridge.demo}</TrackedDemoLink>
          <TrackedSignupLink href={START_FREE_HREF} placement="bridge" className={buttonVariants({ variant: "ghost", size: "lg" })}>{page.bridge.start}</TrackedSignupLink>
        </div>
      </Section>
      <Section className="py-14 md:py-20">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.4fr]">
          <SectionHeading title={page.faqTitle} />
          <Faq items={page.faq} />
        </div>
      </Section>
      <RelatedLinks page="forms" tone="canvas" />
    </>
  );
}
