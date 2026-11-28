"use client";

import { startTransition, useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, CheckCircle2, Loader2, Send } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { submitLead } from "@/server/lead-actions";
import { CLINIC_TYPES, COUNTRIES, fieldErrors, leadSchemas, type FieldErrors, type LeadFormKind, type LeadFormState } from "@/lib/lead-schema";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const input = "mt-1.5 block w-full rounded-xl border bg-white px-3.5 text-[0.9375rem] text-ink placeholder:text-muted/70 transition-shadow focus:border-teal-ink focus:outline-none focus:ring-4 focus:ring-teal/15 aria-[invalid=true]:border-red-500";

/**
 * Demo request / contact / early access form. Validated in the browser for instant feedback and again on the server.
 * The confirmation is shown only after the server confirms delivery; in development mode it says so explicitly.
 */
export function LeadForm({ kind, idPrefix = kind }: { kind: LeadFormKind; idPrefix?: string }) {
  const t = useTranslations("forms");
  const [state, action, pending] = useActionState<LeadFormState, FormData>(submitLead.bind(null, kind), { status: "idle" });
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const errors: FieldErrors = clientErrors ?? (state.status === "invalid" ? state.errors : {});
  const id = (f: string) => `${idPrefix}-${f}`;
  const err = (f: string) => errors[f] && <p id={id(`${f}-error`)} className="mt-1 text-sm text-red-700">{t(`errors.${errors[f] as "required"}`)}</p>;
  const a11y = (f: string) => ({ id: id(f), name: f, "aria-invalid": !!errors[f], "aria-describedby": errors[f] ? id(`${f}-error`) : undefined });
  const needsClinic = kind !== "contact";

  if (state.status === "success") {
    return (
      <div role="status" className="rounded-panel border border-teal-100 bg-teal-50 p-6">
        <p className="flex items-center gap-2 font-display text-lg font-bold text-teal-ink"><CheckCircle2 className="size-5" aria-hidden />{t("success.title")}</p>
        <p className="mt-2 text-ink">{t(`success.${kind}`)}</p>
      </div>
    );
  }

  return (
    <form
      method="post"
      noValidate
      onFocusCapture={() => { if (!startedAt) setStartedAt(Date.now()); }}
      onSubmit={(e) => {
        // Submit inside a transition (not via the form action prop) so fields keep their values after a dev-mode or
        // error response — React would otherwise reset the form.
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const parsed = leadSchemas[kind].safeParse(Object.fromEntries(fd));
        if (!parsed.success) {
          const errs = fieldErrors(parsed.error);
          setClientErrors(errs);
          e.currentTarget.querySelector<HTMLElement>(`[name="${Object.keys(errs)[0]}"]`)?.focus();
          return;
        }
        setClientErrors(null);
        // Fill time measured entirely on the visitor's clock (server and browser clocks often differ by seconds).
        fd.set("elapsed", String(startedAt ? Date.now() - startedAt : 0));
        startTransition(() => action(fd));
      }}
      className="space-y-5"
    >
      {/* Honeypot (hidden from people and assistive tech) */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor={id("website")}>{t("fields.website")}</label>
        <input id={id("website")} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <p className="text-sm text-muted">{t("hints.required")}</p>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={id("name")} className="text-sm font-semibold">{t("fields.name")} <span aria-hidden className="text-red-600">*</span></label>
          <input {...a11y("name")} required autoComplete="name" maxLength={120} placeholder={t("placeholders.name")} className={cn(input, "h-12", errors.name ? "border-red-500" : "border-line-strong")} />
          {err("name")}
        </div>
        <div>
          <label htmlFor={id("email")} className="text-sm font-semibold">{t("fields.email")} <span aria-hidden className="text-red-600">*</span></label>
          <input {...a11y("email")} type="email" required autoComplete="email" maxLength={200} placeholder={t("placeholders.email")} className={cn(input, "h-12", errors.email ? "border-red-500" : "border-line-strong")} />
          {err("email")}
        </div>
        <div className={needsClinic ? "" : "sm:col-span-2"}>
          <label htmlFor={id("clinicName")} className="text-sm font-semibold">{t("fields.clinicName")} {needsClinic && <span aria-hidden className="text-red-600">*</span>}</label>
          <input {...a11y("clinicName")} required={needsClinic} autoComplete="organization" maxLength={160} placeholder={t("placeholders.clinicName")} className={cn(input, "h-12", errors.clinicName ? "border-red-500" : "border-line-strong")} />
          {err("clinicName")}
        </div>
        {needsClinic && (
          <div>
            <label htmlFor={id("clinicType")} className="text-sm font-semibold">{t("fields.clinicType")} <span aria-hidden className="text-red-600">*</span></label>
            <select {...a11y("clinicType")} required defaultValue="dental" className={cn(input, "h-12", errors.clinicType ? "border-red-500" : "border-line-strong")}>
              {CLINIC_TYPES.map((c) => <option key={c} value={c}>{t(`clinicTypes.${c}`)}</option>)}
            </select>
            {err("clinicType")}
          </div>
        )}
        {needsClinic && (
          <div>
            <label htmlFor={id("country")} className="text-sm font-semibold">{t("fields.country")} <span aria-hidden className="text-red-600">*</span></label>
            <select {...a11y("country")} required defaultValue="RS" autoComplete="country" className={cn(input, "h-12", errors.country ? "border-red-500" : "border-line-strong")}>
              {COUNTRIES.map((c) => <option key={c} value={c}>{t(`countries.${c}`)}</option>)}
            </select>
            {err("country")}
          </div>
        )}
        <div className="sm:col-span-2">
          <label htmlFor={id("message")} className="text-sm font-semibold">
            {kind === "contact" ? <>{t("fields.messageRequired")} <span aria-hidden className="text-red-600">*</span></> : t("fields.message")}
          </label>
          <textarea {...a11y("message")} required={kind === "contact"} rows={4} maxLength={2000} placeholder={t("placeholders.message")} className={cn(input, "py-3", errors.message ? "border-red-500" : "border-line-strong")} />
          <p className="mt-1 text-xs text-muted">{t("hints.noPatientData")}</p>
          {err("message")}
        </div>
      </div>
      <div>
        <label htmlFor={id("consent")} className="flex items-start gap-3 text-sm leading-relaxed">
          <input {...a11y("consent")} type="checkbox" required className="mt-1 size-4 shrink-0 rounded border-line-strong accent-[#153B53]" />
          <span>{t.rich("fields.consent", { policy: (chunks) => <Link href="/privacy" className="font-semibold text-teal-ink underline">{chunks}</Link> })} <span aria-hidden className="text-red-600">*</span></span>
        </label>
        {err("consent")}
      </div>

      {(state.status === "error" || state.status === "dev" || (clientErrors && Object.keys(clientErrors).length > 0)) && (
        <div role="alert" className={cn("flex gap-3 rounded-xl p-4 text-sm", state.status === "dev" ? "bg-amber-soft text-amber-ink" : "bg-red-50 text-red-800")}>
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {state.status === "dev" ? (
            <span><strong className="block">{t("devMode.title")}</strong>{t("devMode.body")}</span>
          ) : state.status === "error" ? t(`errors.${state.reason}`) : t("errors.form")}
        </div>
      )}

      <button type="submit" disabled={pending} className={buttonVariants({ size: "lg", className: "w-full sm:w-auto" })}>
        {pending ? <><Loader2 className="animate-spin" aria-hidden />{t("submit.sending")}</> : <><Send aria-hidden />{t(`submit.${kind}`)}</>}
      </button>
    </form>
  );
}
