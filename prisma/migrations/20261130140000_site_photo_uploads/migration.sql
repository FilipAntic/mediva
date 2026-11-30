-- CreateEnum
CREATE TYPE "SitePhotoKind" AS ENUM ('cover', 'gallery', 'dentist');

-- CreateEnum
CREATE TYPE "SitePhotoStatus" AS ENUM ('pending', 'ready');

-- AlterTable
ALTER TABLE "ClinicSite" DROP COLUMN "coverPhoto",
DROP COLUMN "galleryPhotos";

-- CreateTable
CREATE TABLE "SitePhoto" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "kind" "SitePhotoKind" NOT NULL,
    "providerId" UUID,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "status" "SitePhotoStatus" NOT NULL DEFAULT 'pending',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SitePhoto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SitePhoto_tenantId_kind_status_idx" ON "SitePhoto"("tenantId", "kind", "status");

-- AddForeignKey
ALTER TABLE "SitePhoto" ADD CONSTRAINT "SitePhoto_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SitePhoto" ADD CONSTRAINT "SitePhoto_tenantId_providerId_fkey" FOREIGN KEY ("tenantId", "providerId") REFERENCES "Provider"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;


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
