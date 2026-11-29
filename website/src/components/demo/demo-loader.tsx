"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";

function Loading({ error }: { error?: Error | null }) {
  const t = useTranslations("demo");
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(id);
  }, []);
  if (error) {
    return (
      <div role="alert" className="flex min-h-[24rem] flex-col items-center justify-center gap-4 rounded-panel border border-line bg-white p-8 text-center">
        <AlertTriangle className="size-8 text-amber-ink" aria-hidden />
        <p className="text-lg font-bold">{t("error.title")}</p>
        <p className="max-w-md text-muted">{t("error.body")}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => window.location.reload()} className={buttonVariants()}><RotateCcw aria-hidden />{t("error.retry")}</button>
          <Link href="/features" className={buttonVariants({ variant: "secondary" })}>{t("error.screens")}</Link>
        </div>
      </div>
    );
  }
  return (
    <div aria-busy="true" className="flex min-h-[40rem] flex-col items-center justify-center gap-3 rounded-panel border border-line bg-canvas text-muted">
      <Loader2 className="size-6 animate-spin" aria-hidden />
      <p role="status">{slow ? t("loadingSlow") : t("loading")}</p>
    </div>
  );
}

/** The demo bundle is loaded only on the demo page and only in the browser; slow and failed loads are handled. */
export const DemoLoader = dynamic(() => import("./demo-app"), { ssr: false, loading: Loading });
