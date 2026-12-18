import type { Metadata } from "next";
import { Gift } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { formatIsoDate } from "@/lib/dates";
import { requireTenantContext } from "@/server/auth/session";
import { getMemberNews } from "@/server/services/news";
import { NewsList } from "./news-list";

export const metadata: Metadata = { title: "Novosti" };

export default async function NewsPage() {
  const ctx = await requireTenantContext();
  const { items } = await getMemberNews(ctx);
  return (
    <div className="max-w-3xl">
      <PageHeader title="Novosti" description="Nove mogućnosti u Medivi. Obaveštenja možete isključiti na stranici Moj nalog." />
      <Card className="overflow-hidden">
        {items.length === 0 ? (
          <EmptyState icon={<Gift />} title="Nema novosti" description="Ovde ćemo vam javiti kada Mediva dobije novu mogućnost." />
        ) : (
          <NewsList
            items={items.map(({ key, title, body, href, linkLabel, publishedOn, isUnread }) => ({
              key, title, body, href, linkLabel, isUnread, publishedLabel: formatIsoDate(publishedOn, "long"),
            }))}
          />
        )}
      </Card>
    </div>
  );
}
