-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('Contacted', 'Interested', 'FollowUp', 'ProposalSent');

-- AlterTable
ALTER TABLE "crm_leads" ADD COLUMN     "status" "LeadStatus";
