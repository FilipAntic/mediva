-- CreateEnum
CREATE TYPE "TenantOrigin" AS ENUM ('platform', 'self_signup');

-- CreateEnum
CREATE TYPE "PlanKey" AS ENUM ('free', 'pro', 'business');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('active', 'past_due', 'cancelled');

-- CreateEnum
CREATE TYPE "BillingPeriod" AS ENUM ('monthly', 'yearly');

-- CreateEnum
CREATE TYPE "UpgradeRequestStatus" AS ENUM ('open', 'handled', 'dismissed');

-- AlterTable (the free-text "plan" label is dropped at the end, after it is copied into Subscription.note)
ALTER TABLE "Tenant"
ADD COLUMN     "origin" "TenantOrigin" NOT NULL DEFAULT 'platform',
ADD COLUMN     "termsAcceptedAt" TIMESTAMPTZ(3),
ADD COLUMN     "termsVersion" TEXT;

-- CreateTable
CREATE TABLE "Subscription" (
    "tenantId" UUID NOT NULL,
    "plan" "PlanKey" NOT NULL DEFAULT 'free',
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'active',
    "billingPeriod" "BillingPeriod",
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "currentPeriodEnd" TIMESTAMPTZ(3),
    "cancelledAt" TIMESTAMPTZ(3),
    "graceUntil" TIMESTAMPTZ(3),
    "overrides" JSONB,
    "note" TEXT,
    "provider" TEXT,
    "providerRef" TEXT,
    "updatedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("tenantId")
);

-- CreateTable
CREATE TABLE "UpgradeRequest" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "plan" "PlanKey" NOT NULL,
    "trigger" TEXT,
    "message" TEXT,
    "status" "UpgradeRequestStatus" NOT NULL DEFAULT 'open',
    "requestedById" UUID NOT NULL,
    "handledById" UUID,
    "handledAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UpgradeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductEvent" (
    "id" UUID NOT NULL,
    "event" TEXT NOT NULL,
    "tenantId" UUID,
    "userId" UUID,
    "props" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UpgradeRequest_tenantId_createdAt_idx" ON "UpgradeRequest"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "UpgradeRequest_status_createdAt_idx" ON "UpgradeRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ProductEvent_event_createdAt_idx" ON "ProductEvent"("event", "createdAt");

-- CreateIndex
CREATE INDEX "ProductEvent_tenantId_event_idx" ON "ProductEvent"("tenantId", "event");

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UpgradeRequest" ADD CONSTRAINT "UpgradeRequest_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Backfill: every existing clinic was onboarded manually by the platform (pilots) and has had every module.
-- They keep everything they have today: Business plan, active. The old plan label is kept as a note.
INSERT INTO "Subscription" ("tenantId", "plan", "status", "note", "updatedAt")
SELECT t."id", 'business', 'active',
       CASE WHEN t."plan" IS NOT NULL THEN 'Postojeća ordinacija (paket: ' || t."plan" || ')' ELSE 'Postojeća ordinacija (pre uvođenja paketa)' END,
       CURRENT_TIMESTAMP
FROM "Tenant" t;

ALTER TABLE "Tenant" DROP COLUMN "plan";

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
