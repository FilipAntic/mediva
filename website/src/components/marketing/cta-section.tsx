import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { AppPathname } from "@/i18n/routing";
import { buttonVariants } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";

type Target = AppPathname | { pathname: "/demo"; hash: string };

/** Contextual closing call to action — each page passes its own wording and destination. */
export function CtaSection({ title, lead, primary, secondary }: {
  title: string; lead?: string; primary: { label: string; href: Target }; secondary?: { label: string; href: Target };
}) {
  return (
    <section className="bg-white px-4 pb-20 md:pb-24">
      <Reveal className="mx-auto flex max-w-[76rem] flex-col items-start justify-between gap-6 rounded-[1.5rem] bg-navy px-6 py-12 md:flex-row md:items-center md:px-12">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold text-white md:text-3xl">{title}</h2>
          {lead && <p className="mt-3 text-on-navy-muted">{lead}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href={primary.href as never} className={buttonVariants({ variant: "light", size: "lg" })}>{primary.label} <ArrowRight /></Link>
          {secondary && <Link href={secondary.href as never} className={buttonVariants({ variant: "outlineLight", size: "lg" })}>{secondary.label}</Link>}
        </div>
      </Reveal>
    </section>
  );
}

/** Turn a message value like "/demo#voice" into a typed link target. */
export function toTarget(href: string): Target {
  const [path, hash] = href.split("#");
  return hash ? { pathname: "/demo", hash } : (path as AppPathname);
}
