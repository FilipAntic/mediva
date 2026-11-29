import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { SubNav } from "@/components/shell/sub-nav";

export default async function BusinessLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireTenantContext();
  const tabs = [
    ...(can(ctx, "reports.read") || ctx.lockedModules.has("business") ? [{ href: "/business", label: "Izveštaj", exact: true }] : []),
    ...(can(ctx, "expenses.read") ? [{ href: "/business/expenses", label: "Troškovi" }] : []),
  ];
  if (tabs.length === 0) return <NoPermission />;
  return (
    <>
      <PageHeader title="Poslovanje" description="Prihodi, troškovi i potraživanja ordinacije." />
      <SubNav items={tabs} label="Poslovanje" />
      {children}
    </>
  );
}
