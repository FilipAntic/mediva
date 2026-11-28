-- CreateEnum
CREATE TYPE "AIJobStatus" AS ENUM ('completed', 'failed');

-- AlterTable
ALTER TABLE "ClinicalNoteVersion" ADD COLUMN     "aiExtractionId" UUID;

-- AlterTable
ALTER TABLE "TenantSettings" ADD COLUMN     "aiDictationEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "aiDictationEnabledAt" TIMESTAMPTZ(3),
ADD COLUMN     "aiDictationEnabledById" UUID;

-- CreateTable
CREATE TABLE "AITranscription" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "visitId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "status" "AIJobStatus" NOT NULL,
    "transcript" TEXT NOT NULL,
    "normalizedTranscript" TEXT NOT NULL,
    "languageCode" TEXT,
    "durationSec" DOUBLE PRECISION,
    "errorCode" TEXT,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AITranscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIExtraction" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "transcriptionId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "status" "AIJobStatus" NOT NULL,
    "output" JSONB,
    "warnings" JSONB,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "errorCode" TEXT,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIExtraction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AITranscription_tenantId_visitId_idx" ON "AITranscription"("tenantId", "visitId");

-- CreateIndex
CREATE UNIQUE INDEX "AITranscription_tenantId_id_key" ON "AITranscription"("tenantId", "id");

-- CreateIndex
CREATE INDEX "AIExtraction_tenantId_transcriptionId_idx" ON "AIExtraction"("tenantId", "transcriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "AIExtraction_tenantId_id_key" ON "AIExtraction"("tenantId", "id");

-- AddForeignKey
ALTER TABLE "ClinicalNoteVersion" ADD CONSTRAINT "ClinicalNoteVersion_tenantId_aiExtractionId_fkey" FOREIGN KEY ("tenantId", "aiExtractionId") REFERENCES "AIExtraction"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AITranscription" ADD CONSTRAINT "AITranscription_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AITranscription" ADD CONSTRAINT "AITranscription_tenantId_patientId_fkey" FOREIGN KEY ("tenantId", "patientId") REFERENCES "Patient"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AITranscription" ADD CONSTRAINT "AITranscription_tenantId_visitId_fkey" FOREIGN KEY ("tenantId", "visitId") REFERENCES "Visit"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIExtraction" ADD CONSTRAINT "AIExtraction_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIExtraction" ADD CONSTRAINT "AIExtraction_tenantId_transcriptionId_fkey" FOREIGN KEY ("tenantId", "transcriptionId") REFERENCES "AITranscription"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Supabase hardening for the new tables (same as previous migrations).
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
