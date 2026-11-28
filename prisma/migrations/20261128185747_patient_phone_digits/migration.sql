-- DropIndex
DROP INDEX "Patient_tenantId_phone_idx";

-- AlterTable
ALTER TABLE "Patient" ADD COLUMN     "phoneDigits" TEXT;

-- CreateIndex
CREATE INDEX "Patient_tenantId_phoneDigits_idx" ON "Patient"("tenantId", "phoneDigits");
