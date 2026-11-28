import { cn } from "@/lib/utils";

export function Section({ id, className, children, tone = "white", ...rest }: React.HTMLAttributes<HTMLElement> & { tone?: "white" | "canvas" | "clinical" | "navy" }) {
  const tones = { white: "bg-white", canvas: "bg-canvas", clinical: "bg-clinical", navy: "bg-navy text-on-navy" };
  return (
    <section id={id} className={cn("relative py-20 md:py-28", tones[tone], className)} {...rest}>
      <div className="container-page">{children}</div>
    </section>
  );
}

export function Eyebrow({ children, onDark, className }: { children: React.ReactNode; onDark?: boolean; className?: string }) {
  return (
    <p className={cn("mb-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em]", onDark ? "text-teal-300" : "text-teal-ink", className)}>
      <span aria-hidden className={cn("h-px w-6", onDark ? "bg-teal-300/60" : "bg-teal")} />
      {children}
    </p>
  );
}

export function SectionHeading({
  eyebrow, title, lead, align = "left", onDark, as: H = "h2", className,
}: { eyebrow?: string; title: React.ReactNode; lead?: React.ReactNode; align?: "left" | "center"; onDark?: boolean; as?: "h1" | "h2"; className?: string }) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <Eyebrow onDark={onDark}>{eyebrow}</Eyebrow>}
      <H className={cn(H === "h1" ? "text-4xl md:text-5xl lg:text-[3.5rem] lg:leading-[1.05]" : "text-3xl md:text-[2.5rem] md:leading-[1.12]", "font-bold", onDark && "text-white")}>{title}</H>
      {lead && <p className={cn("mt-5 text-lg leading-relaxed", onDark ? "text-on-navy-muted" : "text-muted")}>{lead}</p>}
    </div>
  );
}
