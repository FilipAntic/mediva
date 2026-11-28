-- Remove "other" from Sex (product decision). Existing values are mapped to "unknown" first — no data loss.
UPDATE "Patient" SET "sex" = 'unknown' WHERE "sex" = 'other';

BEGIN;
CREATE TYPE "Sex_new" AS ENUM ('female', 'male', 'unknown');
ALTER TABLE "Patient" ALTER COLUMN "sex" DROP DEFAULT;
ALTER TABLE "Patient" ALTER COLUMN "sex" TYPE "Sex_new" USING ("sex"::text::"Sex_new");
ALTER TYPE "Sex" RENAME TO "Sex_old";
ALTER TYPE "Sex_new" RENAME TO "Sex";
DROP TYPE "Sex_old";
ALTER TABLE "Patient" ALTER COLUMN "sex" SET DEFAULT 'unknown';
COMMIT;
