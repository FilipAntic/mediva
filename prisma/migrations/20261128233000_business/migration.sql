-- CreateEnum
CREATE TYPE "ExpenseCategory" AS ENUM ('supplies', 'lab', 'rent', 'salaries', 'utilities', 'equipment', 'marketing', 'taxes', 'services', 'other');

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "fiscalReceiptNo" TEXT,
ADD COLUMN     "fiscalRecordedAt" TIMESTAMPTZ(3),
ADD COLUMN     "fiscalRecordedById" UUID;

-- CreateTable
CREATE TABLE "Expense" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "locationId" UUID,
    "category" "ExpenseCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "supplier" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'RSD',
    "method" "PaymentMethod" NOT NULL,
    "paidOn" DATE NOT NULL,
    "documentNo" TEXT,
    "voidedAt" TIMESTAMPTZ(3),
    "voidReason" TEXT,
    "voidedById" UUID,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Expense_tenantId_paidOn_idx" ON "Expense"("tenantId", "paidOn");

-- CreateIndex
CREATE UNIQUE INDEX "Expense_tenantId_id_key" ON "Expense"("tenantId", "id");

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_tenantId_locationId_fkey" FOREIGN KEY ("tenantId", "locationId") REFERENCES "Location"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Sanity constraints
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_amount_chk" CHECK ("amount" > 0);
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_description_chk" CHECK (length(btrim("description")) BETWEEN 1 AND 200);
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_void_chk" CHECK (("voidedAt" IS NULL) = ("voidReason" IS NULL));
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_fiscal_no_chk" CHECK ("fiscalReceiptNo" IS NULL OR length(btrim("fiscalReceiptNo")) BETWEEN 1 AND 80);

-- RLS / privileges for the new table (deny-all for API roles, like every app table)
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

-- Grant the new business permissions to existing clinics' system roles (mirrors SYSTEM_ROLE_TEMPLATES).
INSERT INTO "RolePermission" ("tenantId", "roleId", "permission")
SELECT r."tenantId", r."id", p.permission
FROM "Role" r
JOIN (VALUES
  ('owner', 'expenses.read'), ('owner', 'expenses.write'), ('owner', 'reports.read'),
  ('admin', 'expenses.read'), ('admin', 'expenses.write'), ('admin', 'reports.read'),
  ('accountant', 'expenses.read'), ('accountant', 'expenses.write'), ('accountant', 'reports.read')
) AS p(role_key, permission) ON p.role_key = r."key"
WHERE r."isSystem" = true
ON CONFLICT DO NOTHING;
