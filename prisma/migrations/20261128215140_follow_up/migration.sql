-- CreateEnum
CREATE TYPE "FollowUpKind" AS ENUM ('missed_appointment', 'cancelled_appointment', 'follow_up_due', 'incomplete_plan', 'recall_due', 'unpaid_balance', 'manual');

-- CreateEnum
CREATE TYPE "FollowUpStatus" AS ENUM ('pending', 'assigned', 'contacted', 'rescheduled', 'completed', 'dismissed');

-- CreateEnum
CREATE TYPE "FollowUpPriority" AS ENUM ('high', 'normal', 'low');

-- CreateEnum
CREATE TYPE "ContactChannel" AS ENUM ('phone', 'sms', 'viber', 'whatsapp', 'email', 'in_person', 'other');

-- CreateEnum
CREATE TYPE "ContactOutcome" AS ENUM ('reached', 'no_answer', 'left_message', 'message_sent', 'rescheduled', 'declined', 'wrong_number', 'other');

-- AlterTable
ALTER TABLE "TenantSettings" ADD COLUMN     "followUpLastRunAt" TIMESTAMPTZ(3),
ADD COLUMN     "followUpLeadDays" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN     "recallIntervalMonths" INTEGER NOT NULL DEFAULT 6;

-- CreateTable
CREATE TABLE "FollowUpTask" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "kind" "FollowUpKind" NOT NULL,
    "sourceKey" TEXT,
    "appointmentId" UUID,
    "planId" UUID,
    "reason" TEXT NOT NULL,
    "priority" "FollowUpPriority" NOT NULL DEFAULT 'normal',
    "dueDate" DATE NOT NULL,
    "status" "FollowUpStatus" NOT NULL DEFAULT 'pending',
    "assignedToMembershipId" UUID,
    "statusChangedAt" TIMESTAMPTZ(3),
    "resolvedAt" TIMESTAMPTZ(3),
    "resolutionNote" TEXT,
    "autoResolved" BOOLEAN NOT NULL DEFAULT false,
    "createdById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "FollowUpTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FollowUpContact" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "taskId" UUID NOT NULL,
    "channel" "ContactChannel" NOT NULL,
    "outcome" "ContactOutcome" NOT NULL,
    "note" TEXT,
    "contactedById" UUID NOT NULL,
    "contactedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FollowUpContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "recipientMembershipId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "link" TEXT,
    "readAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FollowUpTask_tenantId_status_dueDate_idx" ON "FollowUpTask"("tenantId", "status", "dueDate");

-- CreateIndex
CREATE INDEX "FollowUpTask_tenantId_patientId_idx" ON "FollowUpTask"("tenantId", "patientId");

-- CreateIndex
CREATE UNIQUE INDEX "FollowUpTask_tenantId_id_key" ON "FollowUpTask"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "FollowUpTask_tenantId_sourceKey_key" ON "FollowUpTask"("tenantId", "sourceKey");

-- CreateIndex
CREATE INDEX "FollowUpContact_tenantId_taskId_contactedAt_idx" ON "FollowUpContact"("tenantId", "taskId", "contactedAt");

-- CreateIndex
CREATE INDEX "Notification_tenantId_recipientMembershipId_readAt_idx" ON "Notification"("tenantId", "recipientMembershipId", "readAt");

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_tenantId_patientId_fkey" FOREIGN KEY ("tenantId", "patientId") REFERENCES "Patient"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_tenantId_assignedToMembershipId_fkey" FOREIGN KEY ("tenantId", "assignedToMembershipId") REFERENCES "Membership"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpContact" ADD CONSTRAINT "FollowUpContact_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpContact" ADD CONSTRAINT "FollowUpContact_tenantId_taskId_fkey" FOREIGN KEY ("tenantId", "taskId") REFERENCES "FollowUpTask"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_tenantId_recipientMembershipId_fkey" FOREIGN KEY ("tenantId", "recipientMembershipId") REFERENCES "Membership"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ═══ MEDORA hand-written (Phase 4) ═══
ALTER TABLE "TenantSettings"
  ADD CONSTRAINT "TenantSettings_recall_chk" CHECK ("recallIntervalMonths" BETWEEN 1 AND 36),
  ADD CONSTRAINT "TenantSettings_lead_chk" CHECK ("followUpLeadDays" BETWEEN 0 AND 60);

-- System tasks need a source; manual tasks have none.
ALTER TABLE "FollowUpTask"
  ADD CONSTRAINT "FollowUpTask_source_chk" CHECK (("kind" = 'manual') = ("sourceKey" IS NULL));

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

-- Grant follow-up permissions to existing clinics' system roles (mirrors SYSTEM_ROLE_TEMPLATES).
INSERT INTO "RolePermission" ("tenantId", "roleId", "permission")
SELECT r."tenantId", r."id", p.permission
FROM "Role" r
JOIN (VALUES
  ('owner', 'followup.read'), ('owner', 'followup.manage'),
  ('admin', 'followup.read'), ('admin', 'followup.manage'),
  ('dentist', 'followup.read'),
  ('assistant', 'followup.read'), ('assistant', 'followup.manage'),
  ('receptionist', 'followup.read'), ('receptionist', 'followup.manage'),
  ('accountant', 'followup.read')
) AS p(role_key, permission) ON p.role_key = r."key"
WHERE r."isSystem" = true
ON CONFLICT DO NOTHING;
