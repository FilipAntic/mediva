import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { SubNav } from "@/components/shell/sub-nav";
import { settingsTabsFor } from "./tabs";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireTenantContext();
  const tabs = settingsTabsFor(ctx.vertical).filter((t) => can(ctx, t.permission));
  if (tabs.length === 0) return <NoPermission />;
  return (
    <>
      <PageHeader title="Podešavanja" description={ctx.tenantName} />
      <SubNav items={tabs.map(({ href, label }) => ({ href, label }))} />
      {children}
    </>
  );
}
