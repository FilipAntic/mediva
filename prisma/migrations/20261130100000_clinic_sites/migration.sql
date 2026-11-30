-- CreateEnum
CREATE TYPE "SiteLook" AS ENUM ('svetao', 'klasican', 'topao');

-- CreateEnum
CREATE TYPE "SiteStatus" AS ENUM ('draft', 'published', 'hidden');

-- CreateEnum
CREATE TYPE "SiteRequestStatus" AS ENUM ('open', 'handled');

-- CreateTable
CREATE TABLE "ClinicSite" (
    "tenantId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "look" "SiteLook" NOT NULL DEFAULT 'svetao',
    "color" TEXT NOT NULL DEFAULT 'teal',
    "about" TEXT,
    "showHours" BOOLEAN NOT NULL DEFAULT true,
    "showServices" BOOLEAN NOT NULL DEFAULT true,
    "showPrices" BOOLEAN NOT NULL DEFAULT false,
    "showTeam" BOOLEAN NOT NULL DEFAULT true,
    "showRequestButton" BOOLEAN NOT NULL DEFAULT true,
    "status" "SiteStatus" NOT NULL DEFAULT 'draft',
    "publishedAt" TIMESTAMPTZ(3),
    "updatedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ClinicSite_pkey" PRIMARY KEY ("tenantId")
);

-- CreateTable
CREATE TABLE "SiteRequest" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "preferredTime" TEXT,
    "status" "SiteRequestStatus" NOT NULL DEFAULT 'open',
    "ipHash" TEXT,
    "handledById" UUID,
    "handledAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SiteRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClinicSite_slug_key" ON "ClinicSite"("slug");

-- CreateIndex
CREATE INDEX "SiteRequest_tenantId_createdAt_idx" ON "SiteRequest"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "SiteRequest_ipHash_createdAt_idx" ON "SiteRequest"("ipHash", "createdAt");

-- AddForeignKey
ALTER TABLE "ClinicSite" ADD CONSTRAINT "ClinicSite_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SiteRequest" ADD CONSTRAINT "SiteRequest_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Same hardening as every app table: RLS on (no policies = deny all) and no grants to the Data API roles.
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
