/**
 * Onboard a new clinic (platform operator task).
 *
 *   pnpm tenant:create --name "Stomatološka ordinacija Primer" --slug primer \
 *     --owner-email vlasnik@primer.rs --owner-name "Ime Prezime" [--title "dr stom."] [--provider]
 *
 * Creates the clinic with default roles, working hours and appointment types, and invites the owner
 * by e-mail (Supabase Auth). If the owner already has a MEDORA account, they simply get access.
 * Uses the env file passed by the npm script (.env). For production, run with production env vars.
 */
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { prisma } from "../src/server/db/client";
import { createTenant } from "../src/server/services/tenants";

const { values } = parseArgs({
  options: {
    name: { type: "string" },
    slug: { type: "string" },
    "owner-email": { type: "string" },
    "owner-name": { type: "string" },
    title: { type: "string" },
    provider: { type: "boolean", default: false },
    timezone: { type: "string", default: "Europe/Belgrade" },
  },
});

function fail(msg: string): never {
  console.error(`Error: ${msg}`);
  process.exit(1);
}

async function main() {
  const name = values.name?.trim() || fail("--name is required");
  const slug = values.slug?.trim().toLowerCase() || fail("--slug is required");
  const email = values["owner-email"]?.trim().toLowerCase() || fail("--owner-email is required");
  const fullName = values["owner-name"]?.trim() || fail("--owner-name is required");
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) fail("--slug must be 3–40 chars: a-z, 0-9, -");
  if (await prisma.tenant.findUnique({ where: { slug } })) fail(`slug "${slug}" already exists`);

  const appUrl = (process.env.APP_URL ?? "http://localhost:3100").replace(/\/$/, "");
  let user = await prisma.user.findUnique({ where: { email } });
  let invited = false;
  if (!user) {
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${appUrl}/auth/callback?next=/auth/set-password`,
    });
    if (error || !data.user) fail(`invitation failed: ${error?.message ?? "unknown error"}`);
    user = await prisma.user.create({ data: { id: data.user.id, email, fullName } });
    invited = true;
  }

  const tenant = await createTenant({
    name,
    slug,
    timezone: values.timezone,
    owner: { userId: user.id, email, fullName, title: values.title ?? null, isProvider: values.provider },
  });
  if (invited) {
    // Owner becomes active after setting a password via the invitation link.
    await prisma.membership.updateMany({ where: { tenantId: tenant.id, userId: user.id }, data: { status: "invited" } });
  }
  console.log(`Clinic created: ${tenant.name} (${tenant.slug}, id ${tenant.id})`);
  console.log(invited ? `Invitation e-mail sent to ${email}.` : `${email} already had an account and now owns this clinic.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
