-- CreateEnum
CREATE TYPE "BillingType" AS ENUM ('HOURLY', 'FIXED');

-- CreateEnum
CREATE TYPE "LeadPriority" AS ENUM ('URGENT', 'HIGH', 'MEDIUM', 'LOW');

-- DropForeignKey
ALTER TABLE "crm_expenses" DROP CONSTRAINT "crm_expenses_leadId_fkey";

-- DropForeignKey
ALTER TABLE "crm_expenses" DROP CONSTRAINT "crm_expenses_userId_fkey";

-- DropForeignKey
ALTER TABLE "crm_sales_targets" DROP CONSTRAINT "crm_sales_targets_userId_fkey";

-- DropIndex
DROP INDEX "crm_sales_targets_userId_targetMonth_key";

-- AlterTable
ALTER TABLE "crm_leads" DROP COLUMN "budget",
DROP COLUMN "budgetCurrency",
ADD COLUMN     "billingType" "BillingType",
ADD COLUMN     "fixedPrice" DECIMAL(18,2),
ADD COLUMN     "hourlyRate" DECIMAL(18,2),
ADD COLUMN     "priority" "LeadPriority";

-- AlterTable
ALTER TABLE "crm_meetings" ADD COLUMN     "assistorNotes" VARCHAR(1000);

-- AlterTable
ALTER TABLE "crm_sales_targets" ADD COLUMN     "teamId" INTEGER,
ALTER COLUMN "userId" DROP NOT NULL;

-- DropTable
DROP TABLE "crm_expenses";

-- CreateTable
CREATE TABLE "crm_custom_fields" (
    "id" SERIAL NOT NULL,
    "entity" VARCHAR(20) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "label" VARCHAR(100) NOT NULL,
    "fieldType" VARCHAR(20) NOT NULL,
    "options" VARCHAR(2000),
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_custom_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_custom_field_values" (
    "id" SERIAL NOT NULL,
    "customFieldId" INTEGER NOT NULL,
    "entityId" INTEGER NOT NULL,
    "value" VARCHAR(2000),
    "updatedOn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crm_custom_field_values_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "crm_custom_fields_entity_name_key" ON "crm_custom_fields"("entity", "name");

-- CreateIndex
CREATE UNIQUE INDEX "crm_custom_field_values_customFieldId_entityId_key" ON "crm_custom_field_values"("customFieldId", "entityId");

-- AddForeignKey
ALTER TABLE "crm_sales_targets" ADD CONSTRAINT "crm_sales_targets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "crm_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_sales_targets" ADD CONSTRAINT "crm_sales_targets_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "crm_teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_custom_field_values" ADD CONSTRAINT "crm_custom_field_values_customFieldId_fkey" FOREIGN KEY ("customFieldId") REFERENCES "crm_custom_fields"("id") ON DELETE CASCADE ON UPDATE CASCADE;
