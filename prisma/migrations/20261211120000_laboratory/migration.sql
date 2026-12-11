-- CreateEnum
CREATE TYPE "LabTestKind" AS ENUM ('culture', 'covid_legacy');

-- CreateEnum
CREATE TYPE "LabProtocolStatus" AS ENUM ('open', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "LabResult" AS ENUM ('negative', 'positive');

-- CreateEnum
CREATE TYPE "LabSusceptibility" AS ENUM ('R', 'I', 'S');

-- CreateTable
CREATE TABLE "LabTestType" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "groupName" TEXT NOT NULL,
    "kind" "LabTestKind" NOT NULL DEFAULT 'culture',
    "price" DECIMAL(12,2),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LabTestType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabCommentTemplate" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "testTypeId" UUID,
    "text" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabCommentTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabOrganism" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabOrganism_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabAntibiotic" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "groupName" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabAntibiotic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabProtocol" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "number" INTEGER NOT NULL,
    "patientId" UUID NOT NULL,
    "diagnosis" TEXT,
    "isPregnant" BOOLEAN NOT NULL DEFAULT false,
    "referredBy" TEXT,
    "status" "LabProtocolStatus" NOT NULL DEFAULT 'open',
    "completedAt" TIMESTAMPTZ(3),
    "cancelledAt" TIMESTAMPTZ(3),
    "cancelledById" UUID,
    "cancelReason" TEXT,
    "createdById" UUID,
    "legacyId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LabProtocol_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabAnalysis" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "protocolId" UUID NOT NULL,
    "testTypeId" UUID NOT NULL,
    "price" DECIMAL(12,2),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "sampledAt" TIMESTAMPTZ(3),
    "result" "LabResult",
    "comment" TEXT,
    "directive" TEXT,
    "doneAt" TIMESTAMPTZ(3),
    "doneById" UUID,
    "resultIssuedAt" TIMESTAMPTZ(3),
    "cancelledAt" TIMESTAMPTZ(3),
    "cancelledById" UUID,
    "cancelReason" TEXT,
    "legacyData" JSONB,
    "legacyId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LabAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabIsolate" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "analysisId" UUID NOT NULL,
    "organismName" TEXT NOT NULL,
    "colonyCount" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabIsolate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabSusceptibilityResult" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "isolateId" UUID NOT NULL,
    "antibioticName" TEXT NOT NULL,
    "value" "LabSusceptibility" NOT NULL,

    CONSTRAINT "LabSusceptibilityResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LabTestType_tenantId_id_key" ON "LabTestType"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "LabTestType_tenantId_code_key" ON "LabTestType"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "LabCommentTemplate_tenantId_id_key" ON "LabCommentTemplate"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "LabOrganism_tenantId_id_key" ON "LabOrganism"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "LabOrganism_tenantId_name_key" ON "LabOrganism"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "LabAntibiotic_tenantId_id_key" ON "LabAntibiotic"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "LabAntibiotic_tenantId_name_key" ON "LabAntibiotic"("tenantId", "name");

-- CreateIndex
CREATE INDEX "LabProtocol_tenantId_locationId_createdAt_idx" ON "LabProtocol"("tenantId", "locationId", "createdAt");

-- CreateIndex
CREATE INDEX "LabProtocol_tenantId_patientId_createdAt_idx" ON "LabProtocol"("tenantId", "patientId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "LabProtocol_tenantId_id_key" ON "LabProtocol"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "LabProtocol_tenantId_locationId_year_number_key" ON "LabProtocol"("tenantId", "locationId", "year", "number");

-- CreateIndex
CREATE UNIQUE INDEX "LabProtocol_tenantId_legacyId_key" ON "LabProtocol"("tenantId", "legacyId");

-- CreateIndex
CREATE INDEX "LabAnalysis_tenantId_protocolId_idx" ON "LabAnalysis"("tenantId", "protocolId");

-- CreateIndex
CREATE UNIQUE INDEX "LabAnalysis_tenantId_id_key" ON "LabAnalysis"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "LabAnalysis_tenantId_legacyId_key" ON "LabAnalysis"("tenantId", "legacyId");

-- CreateIndex
CREATE INDEX "LabIsolate_tenantId_analysisId_idx" ON "LabIsolate"("tenantId", "analysisId");

-- CreateIndex
CREATE UNIQUE INDEX "LabIsolate_tenantId_id_key" ON "LabIsolate"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "LabSusceptibilityResult_tenantId_id_key" ON "LabSusceptibilityResult"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "LabSusceptibilityResult_tenantId_isolateId_antibioticName_key" ON "LabSusceptibilityResult"("tenantId", "isolateId", "antibioticName");

-- AddForeignKey
ALTER TABLE "LabTestType" ADD CONSTRAINT "LabTestType_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabCommentTemplate" ADD CONSTRAINT "LabCommentTemplate_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabCommentTemplate" ADD CONSTRAINT "LabCommentTemplate_tenantId_testTypeId_fkey" FOREIGN KEY ("tenantId", "testTypeId") REFERENCES "LabTestType"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabOrganism" ADD CONSTRAINT "LabOrganism_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabAntibiotic" ADD CONSTRAINT "LabAntibiotic_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabProtocol" ADD CONSTRAINT "LabProtocol_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabProtocol" ADD CONSTRAINT "LabProtocol_tenantId_locationId_fkey" FOREIGN KEY ("tenantId", "locationId") REFERENCES "Location"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabProtocol" ADD CONSTRAINT "LabProtocol_tenantId_patientId_fkey" FOREIGN KEY ("tenantId", "patientId") REFERENCES "Patient"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabAnalysis" ADD CONSTRAINT "LabAnalysis_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabAnalysis" ADD CONSTRAINT "LabAnalysis_tenantId_protocolId_fkey" FOREIGN KEY ("tenantId", "protocolId") REFERENCES "LabProtocol"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabAnalysis" ADD CONSTRAINT "LabAnalysis_tenantId_testTypeId_fkey" FOREIGN KEY ("tenantId", "testTypeId") REFERENCES "LabTestType"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabIsolate" ADD CONSTRAINT "LabIsolate_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabIsolate" ADD CONSTRAINT "LabIsolate_tenantId_analysisId_fkey" FOREIGN KEY ("tenantId", "analysisId") REFERENCES "LabAnalysis"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabSusceptibilityResult" ADD CONSTRAINT "LabSusceptibilityResult_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabSusceptibilityResult" ADD CONSTRAINT "LabSusceptibilityResult_tenantId_isolateId_fkey" FOREIGN KEY ("tenantId", "isolateId") REFERENCES "LabIsolate"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;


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
