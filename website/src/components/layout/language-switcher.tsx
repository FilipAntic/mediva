"use client";

import { useLocale, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useTransition } from "react";
import { Languages } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { alternateSlug } from "@/content/alternates";
import { FORM_TEMPLATES_PATHNAME } from "@/content/form-templates";
import { cn } from "@/lib/utils";

/** Keeps the visitor on the same page in the other language (localized slugs are translated). */
export function LanguageSwitcher({ onDark, className }: { onDark?: boolean; className?: string }) {
  const t = useTranslations("language");
  const locale = useLocale();
  const pathname = usePathname();
  const params = useParams<{ slug?: string }>();
  const router = useRouter();
  const [pending, start] = useTransition();

  function go(next: Locale) {
    if (next === locale) return;
    start(() => {
      if (params.slug && (pathname === "/features/[slug]" || pathname === "/resources/[slug]")) {
        const slug = alternateSlug(pathname, params.slug, locale, next);
        if (slug) router.replace({ pathname, params: { slug } }, { locale: next });
        else router.replace(pathname === "/features/[slug]" ? "/features" : "/resources", { locale: next });
        return;
      }
      if (pathname === FORM_TEMPLATES_PATHNAME) {
        router.replace("/", { locale: next }); // This page exists only in Serbian.
        return;
      }
      // Static pages: same internal pathname, other locale.
      router.replace(pathname as Parameters<typeof router.replace>[0], { locale: next });
    });
  }

  return (
    <div role="group" aria-label={t("label")} className={cn("inline-flex items-center gap-1 text-sm", pending && "opacity-60", className)}>
      <Languages aria-hidden className={cn("mr-0.5 size-4", onDark ? "text-on-navy-muted" : "text-muted")} />
      {routing.locales.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          onClick={() => go(l)}
          aria-pressed={l === locale}
          aria-label={t("switchTo", { language: t(l) })}
          className={cn(
            "rounded-md px-2 py-1 font-semibold uppercase tracking-wide transition-colors",
            l === locale
              ? onDark ? "bg-white/10 text-white" : "bg-clinical text-navy"
              : onDark ? "text-on-navy-muted hover:text-white" : "text-muted hover:text-ink",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
