-- AlterEnum
ALTER TYPE "SitePhotoKind" ADD VALUE 'logo';

-- AlterTable
ALTER TABLE "ClinicSite" ADD COLUMN     "viberPhone" TEXT,
ADD COLUMN     "whatsappPhone" TEXT;

