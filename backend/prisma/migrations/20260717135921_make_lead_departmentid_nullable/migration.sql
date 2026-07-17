-- DropForeignKey
ALTER TABLE "crm_leads" DROP CONSTRAINT "crm_leads_departmentId_fkey";

-- AlterTable
ALTER TABLE "crm_leads" ALTER COLUMN "departmentId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "crm_leads" ADD CONSTRAINT "crm_leads_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "crm_departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
