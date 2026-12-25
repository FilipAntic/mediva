-- CreateEnum
CREATE TYPE "ReminderChannel" AS ENUM ('whatsapp');

-- CreateEnum
CREATE TYPE "ReminderStatus" AS ENUM ('sending', 'sent', 'failed', 'skipped');

-- CreateTable
CREATE TABLE "AppointmentReminder" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "appointmentId" UUID NOT NULL,
    "channel" "ReminderChannel" NOT NULL,
    "appointmentStartsAt" TIMESTAMPTZ(3) NOT NULL,
    "status" "ReminderStatus" NOT NULL,
    "skipReason" TEXT,
    "providerMessageId" TEXT,
    "lastError" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AppointmentReminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AppointmentReminder_tenantId_createdAt_idx" ON "AppointmentReminder"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AppointmentReminder_tenantId_id_key" ON "AppointmentReminder"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "AppointmentReminder_tenantId_appointmentId_channel_appointm_key" ON "AppointmentReminder"("tenantId", "appointmentId", "channel", "appointmentStartsAt");

-- AddForeignKey
ALTER TABLE "AppointmentReminder" ADD CONSTRAINT "AppointmentReminder_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppointmentReminder" ADD CONSTRAINT "AppointmentReminder_tenantId_appointmentId_fkey" FOREIGN KEY ("tenantId", "appointmentId") REFERENCES "Appointment"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;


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
