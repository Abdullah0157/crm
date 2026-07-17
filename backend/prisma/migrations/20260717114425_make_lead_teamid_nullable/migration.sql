-- DropForeignKey
ALTER TABLE "crm_leads" DROP CONSTRAINT "crm_leads_teamId_fkey";

-- AlterTable
ALTER TABLE "crm_leads" ALTER COLUMN "teamId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "crm_leads" ADD CONSTRAINT "crm_leads_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "crm_teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
