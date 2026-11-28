"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { LeadForm } from "./lead-form";
import { cn } from "@/lib/utils";

export function ContactTabs() {
  const t = useTranslations("contact.tabs");
  const [tab, setTab] = useState<"demo" | "contact">("demo");
  return (
    <div>
      <div role="tablist" aria-label={t("label")} className="mb-6 inline-flex rounded-full border border-line bg-canvas p-1">
        {(["demo", "contact"] as const).map((k) => (
          <button key={k} type="button" role="tab" id={`ctab-${k}`} aria-selected={tab === k} aria-controls={`cpanel-${k}`} onClick={() => setTab(k)}
            className={cn("rounded-full px-4 py-2 text-sm font-semibold transition-colors", tab === k ? "bg-white text-navy shadow-soft" : "text-muted hover:text-ink")}>
            {t(k)}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`cpanel-${tab}`} aria-labelledby={`ctab-${tab}`}>
        {tab === "demo" ? <LeadForm key="demo" kind="demo" /> : <LeadForm key="contact" kind="contact" />}
      </div>
    </div>
  );
}
