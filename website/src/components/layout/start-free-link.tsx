"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { LABORATORY_PATHNAME, startFreeHrefFor } from "@/content/plans";

/** "Start free" in the header and mobile menu: on the laboratory page it opens the sign-up for a laboratory. */
export function StartFreeLink({ className, children }: { className?: string; children: React.ReactNode }) {
  const isLaboratoryPage = usePathname() === LABORATORY_PATHNAME;
  return <Link href={startFreeHrefFor(isLaboratoryPage ? "laboratory" : "dental") as never} className={className}>{children}</Link>;
}
