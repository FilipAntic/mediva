-- AlterTable
ALTER TABLE "ClinicSite" ADD COLUMN     "coverPhoto" TEXT,
ADD COLUMN     "galleryPhotos" TEXT[] DEFAULT ARRAY[]::TEXT[];

