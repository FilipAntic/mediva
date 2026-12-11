-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "labProtocolId" UUID;

-- CreateIndex
CREATE INDEX "Payment_tenantId_labProtocolId_idx" ON "Payment"("tenantId", "labProtocolId");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_tenantId_labProtocolId_fkey" FOREIGN KEY ("tenantId", "labProtocolId") REFERENCES "LabProtocol"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;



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
