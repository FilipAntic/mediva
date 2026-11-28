import { Plus } from "lucide-react";

/** Native disclosure (details/summary): keyboard and screen-reader friendly, works without JavaScript. */
export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="divide-y divide-line rounded-panel border border-line bg-white">
      {items.map((it) => (
        <details key={it.q} className="group px-6 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 font-display text-[1.0625rem] font-bold text-ink">
            <h3 className="text-[1.0625rem]">{it.q}</h3>
            <Plus className="size-5 shrink-0 text-teal-ink transition-transform duration-300 group-open:rotate-45" aria-hidden />
          </summary>
          <p className="-mt-1 pb-6 pr-10 leading-relaxed text-muted">{it.a}</p>
        </details>
      ))}
    </div>
  );
}
