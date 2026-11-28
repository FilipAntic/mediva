import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  const t = useTranslations("notFound");
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
      <p className="font-display text-7xl font-extrabold text-clinical">404</p>
      <h1 className="mt-4 text-3xl font-bold">{t("title")}</h1>
      <p className="mt-3 max-w-md text-muted">{t("body")}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonVariants()}>{t("home")}</Link>
        <Link href="/demo" className={buttonVariants({ variant: "secondary" })}>{t("demo")}</Link>
      </div>
    </div>
  );
}
