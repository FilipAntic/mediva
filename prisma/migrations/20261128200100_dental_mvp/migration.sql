-- CreateEnum
CREATE TYPE "ProcedureScope" AS ENUM ('tooth', 'mouth', 'general');

-- CreateEnum
CREATE TYPE "OdontogramCategory" AS ENUM ('condition', 'existing');

-- CreateEnum
CREATE TYPE "OdontogramEntryStatus" AS ENUM ('active', 'resolved', 'entered_in_error');

-- CreateEnum
CREATE TYPE "TreatmentPlanStatus" AS ENUM ('active', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "PlanItemStatus" AS ENUM ('planned', 'in_progress', 'completed', 'postponed', 'cancelled');

-- CreateEnum
CREATE TYPE "PlanItemPriority" AS ENUM ('high', 'normal', 'low');

-- CreateEnum
CREATE TYPE "VisitStatus" AS ENUM ('open', 'closed');

-- CreateEnum
CREATE TYPE "ClinicalNoteStatus" AS ENUM ('draft', 'signed');

-- CreateEnum
CREATE TYPE "NoteVersionKind" AS ENUM ('draft', 'original', 'amendment');

-- CreateEnum
CREATE TYPE "DocumentKind" AS ENUM ('xray', 'photo', 'pdf', 'consent', 'report', 'other');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('pending', 'ready', 'rejected', 'archived');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('cash', 'card', 'transfer', 'other');

-- CreateTable
CREATE TABLE "Procedure" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "scope" "ProcedureScope" NOT NULL DEFAULT 'tooth',
    "defaultPrice" DECIMAL(12,2),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Procedure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OdontogramEntry" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "toothNumber" INTEGER NOT NULL,
    "surfaces" TEXT[],
    "category" "OdontogramCategory" NOT NULL,
    "finding" TEXT NOT NULL,
    "note" TEXT,
    "status" "OdontogramEntryStatus" NOT NULL DEFAULT 'active',
    "statusReason" TEXT,
    "statusChangedAt" TIMESTAMPTZ(3),
    "statusChangedById" UUID,
    "visitId" UUID,
    "recordedById" UUID NOT NULL,
    "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OdontogramEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TreatmentPlan" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "status" "TreatmentPlanStatus" NOT NULL DEFAULT 'active',
    "providerId" UUID,
    "notes" TEXT,
    "patientNote" TEXT,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TreatmentPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TreatmentPlanItem" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "toothNumber" INTEGER,
    "surfaces" TEXT[],
    "procedureId" UUID,
    "description" TEXT NOT NULL,
    "price" DECIMAL(12,2),
    "plannedVisits" INTEGER NOT NULL DEFAULT 1,
    "status" "PlanItemStatus" NOT NULL DEFAULT 'planned',
    "priority" "PlanItemPriority" NOT NULL DEFAULT 'normal',
    "estimatedDate" DATE,
    "completedAt" TIMESTAMPTZ(3),
    "providerId" UUID,
    "notes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TreatmentPlanItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Visit" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "providerId" UUID NOT NULL,
    "appointmentId" UUID,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "VisitStatus" NOT NULL DEFAULT 'open',
    "closedAt" TIMESTAMPTZ(3),
    "createdById" UUID NOT NULL,

    CONSTRAINT "Visit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalNote" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "visitId" UUID NOT NULL,
    "status" "ClinicalNoteStatus" NOT NULL DEFAULT 'draft',
    "signedAt" TIMESTAMPTZ(3),
    "signedById" UUID,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ClinicalNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalNoteVersion" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "noteId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "kind" "NoteVersionKind" NOT NULL,
    "chiefComplaint" TEXT,
    "findings" TEXT,
    "diagnosisCode" TEXT,
    "diagnosisText" TEXT,
    "treatmentText" TEXT,
    "recommendations" TEXT,
    "followUpDate" DATE,
    "amendmentReason" TEXT,
    "aiAssisted" BOOLEAN NOT NULL DEFAULT false,
    "authorId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClinicalNoteVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Treatment" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "visitId" UUID,
    "planItemId" UUID,
    "procedureId" UUID,
    "providerId" UUID NOT NULL,
    "toothNumber" INTEGER,
    "surfaces" TEXT[],
    "description" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "performedAt" TIMESTAMPTZ(3) NOT NULL,
    "notes" TEXT,
    "voidedAt" TIMESTAMPTZ(3),
    "voidReason" TEXT,
    "voidedById" UUID,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Treatment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedicalDocument" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "kind" "DocumentKind" NOT NULL,
    "title" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER,
    "status" "DocumentStatus" NOT NULL DEFAULT 'pending',
    "toothNumbers" INTEGER[],
    "takenAt" DATE,
    "uploadedById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMPTZ(3),

    CONSTRAINT "MedicalDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'RSD',
    "method" "PaymentMethod" NOT NULL,
    "paidAt" TIMESTAMPTZ(3) NOT NULL,
    "note" TEXT,
    "receivedById" UUID NOT NULL,
    "voidedAt" TIMESTAMPTZ(3),
    "voidReason" TEXT,
    "voidedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Procedure_tenantId_id_key" ON "Procedure"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Procedure_tenantId_name_key" ON "Procedure"("tenantId", "name");

-- CreateIndex
CREATE INDEX "OdontogramEntry_tenantId_patientId_toothNumber_idx" ON "OdontogramEntry"("tenantId", "patientId", "toothNumber");

-- CreateIndex
CREATE UNIQUE INDEX "OdontogramEntry_tenantId_id_key" ON "OdontogramEntry"("tenantId", "id");

-- CreateIndex
CREATE INDEX "TreatmentPlan_tenantId_patientId_idx" ON "TreatmentPlan"("tenantId", "patientId");

-- CreateIndex
CREATE UNIQUE INDEX "TreatmentPlan_tenantId_id_key" ON "TreatmentPlan"("tenantId", "id");

-- CreateIndex
CREATE INDEX "TreatmentPlanItem_tenantId_planId_idx" ON "TreatmentPlanItem"("tenantId", "planId");

-- CreateIndex
CREATE UNIQUE INDEX "TreatmentPlanItem_tenantId_id_key" ON "TreatmentPlanItem"("tenantId", "id");

-- CreateIndex
CREATE INDEX "Visit_tenantId_patientId_startedAt_idx" ON "Visit"("tenantId", "patientId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Visit_tenantId_id_key" ON "Visit"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Visit_tenantId_appointmentId_key" ON "Visit"("tenantId", "appointmentId");

-- CreateIndex
CREATE INDEX "ClinicalNote_tenantId_patientId_idx" ON "ClinicalNote"("tenantId", "patientId");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalNote_tenantId_id_key" ON "ClinicalNote"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalNoteVersion_tenantId_id_key" ON "ClinicalNoteVersion"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalNoteVersion_noteId_version_key" ON "ClinicalNoteVersion"("noteId", "version");

-- CreateIndex
CREATE INDEX "Treatment_tenantId_patientId_performedAt_idx" ON "Treatment"("tenantId", "patientId", "performedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Treatment_tenantId_id_key" ON "Treatment"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "MedicalDocument_storageKey_key" ON "MedicalDocument"("storageKey");

-- CreateIndex
CREATE INDEX "MedicalDocument_tenantId_patientId_createdAt_idx" ON "MedicalDocument"("tenantId", "patientId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "MedicalDocument_tenantId_id_key" ON "MedicalDocument"("tenantId", "id");

-- CreateIndex
CREATE INDEX "Payment_tenantId_patientId_paidAt_idx" ON "Payment"("tenantId", "patientId", "paidAt");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_tenantId_id_key" ON "Payment"("tenantId", "id");

-- AddForeignKey
ALTER TABLE "Procedure" ADD CONSTRAINT "Procedure_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OdontogramEntry" ADD CONSTRAINT "OdontogramEntry_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OdontogramEntry" ADD CONSTRAINT "OdontogramEntry_tenantId_patientId_fkey" FOREIGN KEY ("tenantId", "patientId") REFERENCES "Patient"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OdontogramEntry" ADD CONSTRAINT "OdontogramEntry_tenantId_visitId_fkey" FOREIGN KEY ("tenantId", "visitId") REFERENCES "Visit"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentPlan" ADD CONSTRAINT "TreatmentPlan_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentPlan" ADD CONSTRAINT "TreatmentPlan_tenantId_patientId_fkey" FOREIGN KEY ("tenantId", "patientId") REFERENCES "Patient"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentPlan" ADD CONSTRAINT "TreatmentPlan_tenantId_providerId_fkey" FOREIGN KEY ("tenantId", "providerId") REFERENCES "Provider"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentPlanItem" ADD CONSTRAINT "TreatmentPlanItem_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentPlanItem" ADD CONSTRAINT "TreatmentPlanItem_tenantId_planId_fkey" FOREIGN KEY ("tenantId", "planId") REFERENCES "TreatmentPlan"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentPlanItem" ADD CONSTRAINT "TreatmentPlanItem_tenantId_procedureId_fkey" FOREIGN KEY ("tenantId", "procedureId") REFERENCES "Procedure"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TreatmentPlanItem" ADD CONSTRAINT "TreatmentPlanItem_tenantId_providerId_fkey" FOREIGN KEY ("tenantId", "providerId") REFERENCES "Provider"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_tenantId_patientId_fkey" FOREIGN KEY ("tenantId", "patientId") REFERENCES "Patient"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_tenantId_providerId_fkey" FOREIGN KEY ("tenantId", "providerId") REFERENCES "Provider"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_tenantId_appointmentId_fkey" FOREIGN KEY ("tenantId", "appointmentId") REFERENCES "Appointment"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalNote" ADD CONSTRAINT "ClinicalNote_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalNote" ADD CONSTRAINT "ClinicalNote_tenantId_patientId_fkey" FOREIGN KEY ("tenantId", "patientId") REFERENCES "Patient"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalNote" ADD CONSTRAINT "ClinicalNote_tenantId_visitId_fkey" FOREIGN KEY ("tenantId", "visitId") REFERENCES "Visit"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalNoteVersion" ADD CONSTRAINT "ClinicalNoteVersion_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalNoteVersion" ADD CONSTRAINT "ClinicalNoteVersion_tenantId_noteId_fkey" FOREIGN KEY ("tenantId", "noteId") REFERENCES "ClinicalNote"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Treatment" ADD CONSTRAINT "Treatment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Treatment" ADD CONSTRAINT "Treatment_tenantId_patientId_fkey" FOREIGN KEY ("tenantId", "patientId") REFERENCES "Patient"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Treatment" ADD CONSTRAINT "Treatment_tenantId_visitId_fkey" FOREIGN KEY ("tenantId", "visitId") REFERENCES "Visit"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Treatment" ADD CONSTRAINT "Treatment_tenantId_planItemId_fkey" FOREIGN KEY ("tenantId", "planItemId") REFERENCES "TreatmentPlanItem"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Treatment" ADD CONSTRAINT "Treatment_tenantId_procedureId_fkey" FOREIGN KEY ("tenantId", "procedureId") REFERENCES "Procedure"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Treatment" ADD CONSTRAINT "Treatment_tenantId_providerId_fkey" FOREIGN KEY ("tenantId", "providerId") REFERENCES "Provider"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicalDocument" ADD CONSTRAINT "MedicalDocument_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicalDocument" ADD CONSTRAINT "MedicalDocument_tenantId_patientId_fkey" FOREIGN KEY ("tenantId", "patientId") REFERENCES "Patient"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_tenantId_patientId_fkey" FOREIGN KEY ("tenantId", "patientId") REFERENCES "Patient"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ═════════════════════════════════════════════════════════════════════════════
-- MEDORA hand-written constraints (Phase 2)
-- ═════════════════════════════════════════════════════════════════════════════

-- FDI (ISO 3950) tooth numbers: permanent 11–48, primary 51–85.
CREATE OR REPLACE FUNCTION app.is_fdi_tooth(t integer) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$
  SELECT t IS NULL OR (t % 10 BETWEEN 1 AND 8 AND t / 10 BETWEEN 1 AND 4) OR (t % 10 BETWEEN 1 AND 5 AND t / 10 BETWEEN 5 AND 8)
$$;

ALTER TABLE "OdontogramEntry"
  ADD CONSTRAINT "OdontogramEntry_tooth_chk" CHECK (app.is_fdi_tooth("toothNumber")),
  ADD CONSTRAINT "OdontogramEntry_surfaces_chk" CHECK ("surfaces" <@ ARRAY['M','D','O','B','L']::text[]);
ALTER TABLE "TreatmentPlanItem"
  ADD CONSTRAINT "TreatmentPlanItem_tooth_chk" CHECK (app.is_fdi_tooth("toothNumber")),
  ADD CONSTRAINT "TreatmentPlanItem_surfaces_chk" CHECK ("surfaces" <@ ARRAY['M','D','O','B','L']::text[]),
  ADD CONSTRAINT "TreatmentPlanItem_price_chk" CHECK ("price" IS NULL OR "price" >= 0),
  ADD CONSTRAINT "TreatmentPlanItem_visits_chk" CHECK ("plannedVisits" BETWEEN 1 AND 50);
ALTER TABLE "Treatment"
  ADD CONSTRAINT "Treatment_tooth_chk" CHECK (app.is_fdi_tooth("toothNumber")),
  ADD CONSTRAINT "Treatment_surfaces_chk" CHECK ("surfaces" <@ ARRAY['M','D','O','B','L']::text[]),
  ADD CONSTRAINT "Treatment_price_chk" CHECK ("price" >= 0);
ALTER TABLE "Procedure"
  ADD CONSTRAINT "Procedure_price_chk" CHECK ("defaultPrice" IS NULL OR "defaultPrice" >= 0);
ALTER TABLE "Payment"
  ADD CONSTRAINT "Payment_amount_chk" CHECK ("amount" > 0);

-- Signed clinical content is immutable: only draft versions may change.
CREATE OR REPLACE FUNCTION app.note_version_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."kind" <> 'draft' THEN
    RAISE EXCEPTION 'Signed clinical note versions are immutable (% blocked)', TG_OP;
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;
CREATE TRIGGER "ClinicalNoteVersion_immutable"
  BEFORE UPDATE OR DELETE ON "ClinicalNoteVersion"
  FOR EACH ROW EXECUTE FUNCTION app.note_version_guard();

CREATE OR REPLACE FUNCTION app.note_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Clinical notes cannot be deleted';
  END IF;
  IF OLD."status" = 'signed' AND (NEW."status" <> 'signed' OR NEW."signedAt" IS DISTINCT FROM OLD."signedAt" OR NEW."signedById" IS DISTINCT FROM OLD."signedById") THEN
    RAISE EXCEPTION 'A signed clinical note cannot be unsigned or re-signed';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "ClinicalNote_guard"
  BEFORE UPDATE OR DELETE ON "ClinicalNote"
  FOR EACH ROW EXECUTE FUNCTION app.note_guard();

-- Supabase hardening for the new tables (same as init).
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

-- Grant Phase 2 permissions to existing clinics' system roles (mirrors SYSTEM_ROLE_TEMPLATES).
INSERT INTO "RolePermission" ("tenantId", "roleId", "permission")
SELECT r."tenantId", r."id", p.permission
FROM "Role" r
JOIN (VALUES
  ('owner', 'clinical.read'), ('owner', 'clinical.write'), ('owner', 'clinical.sign'),
  ('owner', 'documents.read'), ('owner', 'documents.write'), ('owner', 'finance.read'), ('owner', 'finance.write'), ('owner', 'catalog.configure'),
  ('admin', 'documents.read'), ('admin', 'documents.write'), ('admin', 'finance.read'), ('admin', 'finance.write'), ('admin', 'catalog.configure'),
  ('dentist', 'clinical.read'), ('dentist', 'clinical.write'), ('dentist', 'clinical.sign'), ('dentist', 'documents.read'), ('dentist', 'documents.write'), ('dentist', 'finance.read'),
  ('assistant', 'clinical.read'), ('assistant', 'clinical.write'), ('assistant', 'documents.read'), ('assistant', 'documents.write'),
  ('receptionist', 'finance.read'), ('receptionist', 'finance.write'),
  ('accountant', 'finance.read'), ('accountant', 'finance.write')
) AS p(role_key, permission) ON p.role_key = r."key"
WHERE r."isSystem" = true
ON CONFLICT DO NOTHING;
