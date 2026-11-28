-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "plan" TEXT,
ADD COLUMN     "statusReason" TEXT;

-- CreateTable
CREATE TABLE "TenantModule" (
    "tenantId" UUID NOT NULL,
    "module" TEXT NOT NULL,
    "available" BOOLEAN NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "updatedById" UUID,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TenantModule_pkey" PRIMARY KEY ("tenantId","module")
);

-- AddForeignKey
ALTER TABLE "TenantModule" ADD CONSTRAINT "TenantModule_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Module keys are validated in the application (catalog in src/server/modules.ts); keep them sane here.
ALTER TABLE "TenantModule" ADD CONSTRAINT "TenantModule_key_chk" CHECK ("module" ~ '^[a-z][a-z_]{1,39}$');
-- Note: `enabled` may be true while `available` is false — the owner's choice is remembered while the
-- platform switch is off. Effective state = available AND enabled (and required modules active).

DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'app' AND tablename <> '_prisma_migrations' LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA app FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA app FROM authenticated;
  END IF;
END $$;
