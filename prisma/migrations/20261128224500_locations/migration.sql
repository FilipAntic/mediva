-- Locations (offices / business premises). Every clinic gets a primary location; existing chairs, appointments,
-- visits and payments are assigned to it, and the clinic's working hours move to it.

-- 1) Location table
CREATE TABLE "Location" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "workingHours" JSONB NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Location_tenantId_id_key" ON "Location"("tenantId", "id");
CREATE UNIQUE INDEX "Location_tenantId_name_key" ON "Location"("tenantId", "name");
ALTER TABLE "Location" ADD CONSTRAINT "Location_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- Exactly one primary location per clinic (at most one here; "at least one" is guaranteed by the app + backfill).
CREATE UNIQUE INDEX "Location_one_primary" ON "Location"("tenantId") WHERE "isPrimary";
-- The primary location cannot be inactive.
ALTER TABLE "Location" ADD CONSTRAINT "Location_primary_active_chk" CHECK (NOT "isPrimary" OR "active");
ALTER TABLE "Location" ADD CONSTRAINT "Location_name_chk" CHECK (length(btrim("name")) BETWEEN 1 AND 80);

-- 2) Backfill: one primary location per existing clinic, with the clinic's hours, address and phone
INSERT INTO "Location" ("id", "tenantId", "name", "address", "phone", "workingHours", "isPrimary", "active", "updatedAt")
SELECT gen_random_uuid(), s."tenantId", 'Glavna lokacija', s."address", s."phone", s."workingHours", true, true, CURRENT_TIMESTAMP
FROM "TenantSettings" s;

-- 3) Location columns (nullable → backfill → NOT NULL)
ALTER TABLE "Resource" ADD COLUMN "locationId" UUID;
ALTER TABLE "Appointment" ADD COLUMN "locationId" UUID;
ALTER TABLE "Visit" ADD COLUMN "locationId" UUID;
ALTER TABLE "Payment" ADD COLUMN "locationId" UUID;

UPDATE "Resource" r SET "locationId" = l."id" FROM "Location" l WHERE l."tenantId" = r."tenantId" AND l."isPrimary";
UPDATE "Appointment" a SET "locationId" = l."id" FROM "Location" l WHERE l."tenantId" = a."tenantId" AND l."isPrimary";
UPDATE "Visit" v SET "locationId" = l."id" FROM "Location" l WHERE l."tenantId" = v."tenantId" AND l."isPrimary";
UPDATE "Payment" p SET "locationId" = l."id" FROM "Location" l WHERE l."tenantId" = p."tenantId" AND l."isPrimary";

ALTER TABLE "Resource" ALTER COLUMN "locationId" SET NOT NULL;
ALTER TABLE "Appointment" ALTER COLUMN "locationId" SET NOT NULL;
ALTER TABLE "Visit" ALTER COLUMN "locationId" SET NOT NULL;
ALTER TABLE "Payment" ALTER COLUMN "locationId" SET NOT NULL;

-- 4) Working hours now live on the location
ALTER TABLE "TenantSettings" DROP COLUMN "workingHours";

-- 5) Indexes and foreign keys (composite: a row can only reference a location of its own clinic)
DROP INDEX "Resource_tenantId_name_key";
CREATE UNIQUE INDEX "Resource_tenantId_locationId_name_key" ON "Resource"("tenantId", "locationId", "name");
CREATE UNIQUE INDEX "Resource_tenantId_id_locationId_key" ON "Resource"("tenantId", "id", "locationId");
CREATE INDEX "Appointment_tenantId_locationId_startsAt_idx" ON "Appointment"("tenantId", "locationId", "startsAt");
CREATE INDEX "Payment_tenantId_locationId_paidAt_idx" ON "Payment"("tenantId", "locationId", "paidAt");

ALTER TABLE "Resource" ADD CONSTRAINT "Resource_tenantId_locationId_fkey" FOREIGN KEY ("tenantId", "locationId") REFERENCES "Location"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_tenantId_locationId_fkey" FOREIGN KEY ("tenantId", "locationId") REFERENCES "Location"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_tenantId_locationId_fkey" FOREIGN KEY ("tenantId", "locationId") REFERENCES "Location"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_tenantId_locationId_fkey" FOREIGN KEY ("tenantId", "locationId") REFERENCES "Location"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- An appointment's chair/room must be at the appointment's location. MATCH SIMPLE: not checked when resourceId is NULL.
-- ON UPDATE RESTRICT: a chair with appointments cannot be moved to another location (history stays correct).
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_resource_location_fkey"
  FOREIGN KEY ("tenantId", "resourceId", "locationId") REFERENCES "Resource"("tenantId", "id", "locationId")
  ON DELETE RESTRICT ON UPDATE RESTRICT;

-- 6) RLS / privileges for the new table (same policy as all app tables: deny-all for API roles)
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
