"use client";

import { Link } from "@/i18n/navigation";
import { trackEvent } from "@/lib/track-event";

type LinkProps = { className?: string; children: React.ReactNode };

/** Direct download of a file from this site (no form, no new page). */
export function DownloadLink({ href, form, format, className, children }: LinkProps & { href: string; form: string; format: string }) {
  return <a href={href} download className={className} onClick={() => trackEvent("form_download", { form, format })}>{children}</a>;
}

/** `placement` says which link on the page was used. */
export function TrackedDemoLink({ placement, className, children }: LinkProps & { placement: string }) {
  return <Link href="/demo" className={className} onClick={() => trackEvent("demo_click", { placement })}>{children}</Link>;
}

export function TrackedSignupLink({ href, placement, className, children }: LinkProps & { href: string; placement: string }) {
  return <Link href={href as never} className={className} onClick={() => trackEvent("signup_click", { placement })}>{children}</Link>;
}
