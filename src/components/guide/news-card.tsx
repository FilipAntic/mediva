import { Gift, X } from "lucide-react";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { LinkButton } from "@/components/ui/button";
import type { ActionState } from "@/lib/action-state";
import type { NewsItem } from "@/lib/guide/whats-new";

type HideAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/** One important news item on the dashboard, until the member closes it or opens the news page. */
export function NewsCard({ item, hideAction }: { item: NewsItem; hideAction: HideAction }) {
  return (
    <section aria-label="Novost" className="mb-6 flex items-start gap-3 rounded-xl border border-teal-200 bg-white p-5 shadow-sm">
      <Gift className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">Novo: {item.title}</p>
        <p className="mt-1 text-sm text-slate-600">{item.body}</p>
        <LinkButton href={item.href} variant="secondary" size="sm" className="mt-3">{item.linkLabel}</LinkButton>
      </div>
      <ActionForm action={hideAction}>
        <SubmitButton variant="ghost" size="sm" pendingText="…" aria-label="Sakrij novost"><X aria-hidden /></SubmitButton>
        <FormMessage />
      </ActionForm>
    </section>
  );
}
