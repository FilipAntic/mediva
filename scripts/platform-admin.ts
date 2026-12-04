/**
 * Grant or revoke the Mediva platform-admin role (platform operator task).
 *
 *   pnpm platform:admin --email ti@primer.rs --name "Ime Prezime"     # grant (invites by e-mail if no account yet)
 *   pnpm platform:admin --email ti@primer.rs --revoke                  # revoke
 *
 * A platform admin manages clinics in /platform (onboarding, status, modules) and must use two-factor login.
 * It gives NO access to clinic data. For production run with production env:
 *   pnpm exec dotenv -e .env.production -o -- tsx scripts/platform-admin.ts --email … --name …
 */
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { prisma } from "../src/server/db/client";
import { auditSystem } from "../src/server/audit";

const { values } = parseArgs({
  options: { email: { type: "string" }, name: { type: "string" }, revoke: { type: "boolean", default: false } },
});

function fail(msg: string): never {
  console.error(`Error: ${msg}`);
  process.exit(1);
}

async function main() {
  const email = values.email?.trim().toLowerCase() || fail("--email is required");
  let user = await prisma.user.findUnique({ where: { email } });

  if (values.revoke) {
    if (!user?.isPlatformAdmin) fail(`${email} is not a platform admin`);
    await prisma.user.update({ where: { id: user.id }, data: { isPlatformAdmin: false } });
    await auditSystem({ action: "platform.admin_changed", entityType: "User", entityId: user.id, metadata: { isPlatformAdmin: false } });
    console.log(`Platform admin revoked for ${email}.`);
    return;
  }

  let invited = false;
  if (!user) {
    const fullName = values.name?.trim() || fail("--name is required for a new account");
    const appUrl = (process.env.APP_URL ?? "http://localhost:3100").replace(/\/$/, "");
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${appUrl}/auth/callback?next=/auth/set-password` });
    if (error || !data.user) fail(`invitation failed: ${error?.message ?? "unknown error"}`);
    user = await prisma.user.create({ data: { id: data.user.id, email, fullName } });
    invited = true;
  }
  await prisma.user.update({ where: { id: user.id }, data: { isPlatformAdmin: true } });
  await auditSystem({ action: "platform.admin_changed", entityType: "User", entityId: user.id, metadata: { isPlatformAdmin: true } });
  console.log(invited
    ? `Invitation sent to ${email}. After setting a password, log in and open /platform (two-factor setup follows).`
    : `${email} is now a platform admin. Log in and open /platform (two-factor setup follows).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
