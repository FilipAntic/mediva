-- AlterTable
ALTER TABLE "AppointmentReminder" ADD COLUMN     "calendarCode" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "AppointmentReminder_calendarCode_key" ON "AppointmentReminder"("calendarCode");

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
