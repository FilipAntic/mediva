"use client";

import { startTransition, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { markAllNewsSeenAction } from "./actions";

export interface NewsListItem {
  key: string;
  title: string;
  body: string;
  href: string;
  linkLabel: string;
  publishedLabel: string;
  isUnread: boolean;
}

/** Opening the page marks everything as seen; the "Novo" labels stay until the member leaves it. */
export function NewsList({ items }: { items: NewsListItem[] }) {
  const [newKeys] = useState(() => new Set(items.filter((item) => item.isUnread).map((item) => item.key)));
  const hasNew = newKeys.size > 0;
  useEffect(() => {
    if (hasNew) startTransition(async () => { await markAllNewsSeenAction(); });
  }, [hasNew]);
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((item) => (
        <li key={item.key} className="px-5 py-4">
          <p className="flex items-center gap-2 font-medium text-slate-900">
            {item.title}
            {newKeys.has(item.key) && <Badge tone="teal">Novo</Badge>}
          </p>
          <p className="mt-1 text-sm text-slate-600">{item.body}</p>
          <p className="mt-2 flex items-center gap-3 text-xs text-slate-500">
            {item.publishedLabel}
            <Link href={item.href} className="text-sm font-medium text-teal-700 hover:underline">{item.linkLabel}</Link>
          </p>
        </li>
      ))}
    </ul>
  );
}
