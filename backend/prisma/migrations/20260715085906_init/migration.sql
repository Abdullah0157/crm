-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('SuperAdmin', 'Manager', 'Agent');

-- CreateEnum
CREATE TYPE "TeamRole" AS ENUM ('TeamLeader', 'Agent', 'Assister');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('Pending', 'InProgress', 'Done');

-- CreateEnum
CREATE TYPE "MeetingType" AS ENUM ('Call', 'Video', 'InPerson');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('MeetingBooked', 'LeadStageChanged', 'LeadAssigned', 'PaymentAdded');

-- CreateTable
CREATE TABLE "crm_users" (
    "id" SERIAL NOT NULL,
    "fullName" VARCHAR(100) NOT NULL,
    "email" VARCHAR(200) NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "workCode" VARCHAR(50),
    "phone" VARCHAR(50),
    "profileImage" VARCHAR(200),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_departments" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_teams" (
    "id" SERIAL NOT NULL,
    "departmentId" INTEGER NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_team_members" (
    "id" SERIAL NOT NULL,
    "teamId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "crmRole" "TeamRole" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "joinedOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_team_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_manager_departments" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "departmentId" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "assignedOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_manager_departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_sources" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "platform" VARCHAR(50) NOT NULL,
    "connectType" VARCHAR(20),
    "hasConnects" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "crm_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_services" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "category" VARCHAR(50) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "crm_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_pipeline_stages" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "displayOrder" INTEGER NOT NULL,
    "bgColor" VARCHAR(50) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "crm_pipeline_stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_bid_profiles" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "platform" VARCHAR(50) NOT NULL,
    "profileName" VARCHAR(100) NOT NULL,
    "profileUrl" VARCHAR(500),
    "connectType" VARCHAR(20),
    "isPremium" BOOLEAN NOT NULL DEFAULT false,
    "premiumAmount" DECIMAL(10,2),
    "premiumDate" DATE,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "memo" VARCHAR(500),

    CONSTRAINT "crm_bid_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_payment_structures" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "crm_payment_structures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_payment_methods" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "crm_payment_methods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_leads" (
    "id" SERIAL NOT NULL,
    "title" VARCHAR(256) NOT NULL,
    "sourceId" INTEGER NOT NULL,
    "bidProfileId" INTEGER,
    "connectsUsed" INTEGER,
    "jobUrl" VARCHAR(500),
    "proposalUrl" VARCHAR(500),
    "linkedinUrl" VARCHAR(500),
    "profileName" VARCHAR(100),
    "companyName" VARCHAR(100),
    "clientName" VARCHAR(100),
    "clientEmail" VARCHAR(100),
    "clientPhone" VARCHAR(50),
    "clientLocation" VARCHAR(100),
    "chatLink" VARCHAR(500),
    "budget" DECIMAL(18,2),
    "budgetCurrency" VARCHAR(10),
    "description" TEXT,
    "pipelineStageId" INTEGER NOT NULL,
    "onboardedDate" DATE,
    "lostReason" VARCHAR(200),
    "agentId" INTEGER NOT NULL,
    "assisterId" INTEGER,
    "teamId" INTEGER NOT NULL,
    "departmentId" INTEGER NOT NULL,
    "isBad" BOOLEAN NOT NULL DEFAULT false,
    "badRemarks" VARCHAR(1000),
    "badRemarkImg" VARCHAR(100),
    "tags" VARCHAR(500),
    "memo" VARCHAR(1000),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" INTEGER NOT NULL,
    "updatedOn" TIMESTAMP(3),
    "updatedById" INTEGER,

    CONSTRAINT "crm_leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_lead_services" (
    "id" SERIAL NOT NULL,
    "leadId" INTEGER NOT NULL,
    "serviceId" INTEGER NOT NULL,

    CONSTRAINT "crm_lead_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_lead_stage_history" (
    "id" SERIAL NOT NULL,
    "leadId" INTEGER NOT NULL,
    "fromStageId" INTEGER,
    "toStageId" INTEGER NOT NULL,
    "changedOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "changedById" INTEGER NOT NULL,
    "notes" VARCHAR(500),

    CONSTRAINT "crm_lead_stage_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_lead_assignment_history" (
    "id" SERIAL NOT NULL,
    "leadId" INTEGER NOT NULL,
    "assignedToId" INTEGER NOT NULL,
    "assignedRole" "TeamRole" NOT NULL,
    "assignedById" INTEGER NOT NULL,
    "assignedOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedOn" TIMESTAMP(3),

    CONSTRAINT "crm_lead_assignment_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_follow_ups" (
    "id" SERIAL NOT NULL,
    "leadId" INTEGER NOT NULL,
    "followUpDateTime" TIMESTAMP(3) NOT NULL,
    "feedback" VARCHAR(1000) NOT NULL,
    "nextFollowUpDate" TIMESTAMP(3),
    "userId" INTEGER NOT NULL,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_lead_tasks" (
    "id" SERIAL NOT NULL,
    "leadId" INTEGER NOT NULL,
    "taskDetail" VARCHAR(500) NOT NULL,
    "assignedToId" INTEGER NOT NULL,
    "assignedById" INTEGER NOT NULL,
    "dueDate" TIMESTAMP(3),
    "status" "TaskStatus" NOT NULL DEFAULT 'Pending',
    "completedOn" TIMESTAMP(3),
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_lead_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_meetings" (
    "id" SERIAL NOT NULL,
    "leadId" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "meetingDateTime" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER,
    "meetingType" "MeetingType" NOT NULL,
    "meetingLink" VARCHAR(500),
    "notes" VARCHAR(1000),
    "outcome" VARCHAR(500),
    "bookedById" INTEGER NOT NULL,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "crm_meetings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_meeting_attendees" (
    "id" SERIAL NOT NULL,
    "meetingId" INTEGER NOT NULL,
    "name" VARCHAR(100),
    "email" VARCHAR(200) NOT NULL,
    "notificationSent" BOOLEAN NOT NULL DEFAULT false,
    "sentOn" TIMESTAMP(3),

    CONSTRAINT "crm_meeting_attendees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_payments" (
    "id" SERIAL NOT NULL,
    "leadId" INTEGER NOT NULL,
    "paymentStructureId" INTEGER NOT NULL,
    "paymentMethodId" INTEGER NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "currency" VARCHAR(10) NOT NULL,
    "paymentDate" DATE,
    "paymentMonth" DATE,
    "dueDate" DATE,
    "isPaid" BOOLEAN NOT NULL DEFAULT false,
    "paidOn" TIMESTAMP(3),
    "memo" VARCHAR(500),
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" INTEGER NOT NULL,

    CONSTRAINT "crm_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_connects_budgets" (
    "id" SERIAL NOT NULL,
    "teamId" INTEGER,
    "agentId" INTEGER,
    "sourceId" INTEGER NOT NULL,
    "departmentId" INTEGER,
    "month" DATE NOT NULL,
    "totalBudget" INTEGER NOT NULL,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" INTEGER NOT NULL,

    CONSTRAINT "crm_connects_budgets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_notifications" (
    "id" SERIAL NOT NULL,
    "recipientId" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "message" VARCHAR(1000) NOT NULL,
    "type" "NotificationType" NOT NULL,
    "referenceId" INTEGER,
    "referenceType" VARCHAR(20),
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_email_logs" (
    "id" SERIAL NOT NULL,
    "meetingId" INTEGER,
    "toEmail" VARCHAR(200) NOT NULL,
    "toName" VARCHAR(100),
    "subject" VARCHAR(500) NOT NULL,
    "isSent" BOOLEAN NOT NULL DEFAULT false,
    "sentOn" TIMESTAMP(3),
    "errorMessage" VARCHAR(1000),

    CONSTRAINT "crm_email_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_lead_attachments" (
    "id" SERIAL NOT NULL,
    "leadId" INTEGER NOT NULL,
    "fileName" VARCHAR(200) NOT NULL,
    "originalName" VARCHAR(200) NOT NULL,
    "fileType" VARCHAR(50) NOT NULL,
    "fileSizeKb" INTEGER NOT NULL,
    "uploadedById" INTEGER NOT NULL,
    "uploadedOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_lead_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "crm_users_email_key" ON "crm_users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "crm_lead_services_leadId_serviceId_key" ON "crm_lead_services"("leadId", "serviceId");

-- AddForeignKey
ALTER TABLE "crm_teams" ADD CONSTRAINT "crm_teams_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "crm_departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_team_members" ADD CONSTRAINT "crm_team_members_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "crm_teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_team_members" ADD CONSTRAINT "crm_team_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_manager_departments" ADD CONSTRAINT "crm_manager_departments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_manager_departments" ADD CONSTRAINT "crm_manager_departments_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "crm_departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_bid_profiles" ADD CONSTRAINT "crm_bid_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_leads" ADD CONSTRAINT "crm_leads_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "crm_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_leads" ADD CONSTRAINT "crm_leads_bidProfileId_fkey" FOREIGN KEY ("bidProfileId") REFERENCES "crm_bid_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_leads" ADD CONSTRAINT "crm_leads_pipelineStageId_fkey" FOREIGN KEY ("pipelineStageId") REFERENCES "crm_pipeline_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_leads" ADD CONSTRAINT "crm_leads_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_leads" ADD CONSTRAINT "crm_leads_assisterId_fkey" FOREIGN KEY ("assisterId") REFERENCES "crm_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_leads" ADD CONSTRAINT "crm_leads_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "crm_teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_leads" ADD CONSTRAINT "crm_leads_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "crm_departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_leads" ADD CONSTRAINT "crm_leads_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_leads" ADD CONSTRAINT "crm_leads_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "crm_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_services" ADD CONSTRAINT "crm_lead_services_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "crm_leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_services" ADD CONSTRAINT "crm_lead_services_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "crm_services"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_stage_history" ADD CONSTRAINT "crm_lead_stage_history_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "crm_leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_stage_history" ADD CONSTRAINT "crm_lead_stage_history_fromStageId_fkey" FOREIGN KEY ("fromStageId") REFERENCES "crm_pipeline_stages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_stage_history" ADD CONSTRAINT "crm_lead_stage_history_toStageId_fkey" FOREIGN KEY ("toStageId") REFERENCES "crm_pipeline_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_stage_history" ADD CONSTRAINT "crm_lead_stage_history_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_assignment_history" ADD CONSTRAINT "crm_lead_assignment_history_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "crm_leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_assignment_history" ADD CONSTRAINT "crm_lead_assignment_history_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_assignment_history" ADD CONSTRAINT "crm_lead_assignment_history_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_follow_ups" ADD CONSTRAINT "crm_follow_ups_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "crm_leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_follow_ups" ADD CONSTRAINT "crm_follow_ups_userId_fkey" FOREIGN KEY ("userId") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_tasks" ADD CONSTRAINT "crm_lead_tasks_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "crm_leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_tasks" ADD CONSTRAINT "crm_lead_tasks_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_tasks" ADD CONSTRAINT "crm_lead_tasks_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_meetings" ADD CONSTRAINT "crm_meetings_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "crm_leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_meetings" ADD CONSTRAINT "crm_meetings_bookedById_fkey" FOREIGN KEY ("bookedById") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_meeting_attendees" ADD CONSTRAINT "crm_meeting_attendees_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "crm_meetings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_payments" ADD CONSTRAINT "crm_payments_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "crm_leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_payments" ADD CONSTRAINT "crm_payments_paymentStructureId_fkey" FOREIGN KEY ("paymentStructureId") REFERENCES "crm_payment_structures"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_payments" ADD CONSTRAINT "crm_payments_paymentMethodId_fkey" FOREIGN KEY ("paymentMethodId") REFERENCES "crm_payment_methods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_payments" ADD CONSTRAINT "crm_payments_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_connects_budgets" ADD CONSTRAINT "crm_connects_budgets_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "crm_teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_connects_budgets" ADD CONSTRAINT "crm_connects_budgets_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "crm_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_connects_budgets" ADD CONSTRAINT "crm_connects_budgets_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "crm_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_connects_budgets" ADD CONSTRAINT "crm_connects_budgets_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "crm_departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_connects_budgets" ADD CONSTRAINT "crm_connects_budgets_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_notifications" ADD CONSTRAINT "crm_notifications_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_email_logs" ADD CONSTRAINT "crm_email_logs_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "crm_meetings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_attachments" ADD CONSTRAINT "crm_lead_attachments_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "crm_leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_lead_attachments" ADD CONSTRAINT "crm_lead_attachments_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
