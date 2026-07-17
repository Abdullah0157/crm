-- CreateTable
CREATE TABLE "crm_contracts" (
    "id" SERIAL NOT NULL,
    "contractNumber" VARCHAR(50) NOT NULL,
    "leadId" INTEGER NOT NULL,
    "quotationId" INTEGER,
    "title" VARCHAR(200) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'Draft',
    "value" DECIMAL(18,2),
    "currency" VARCHAR(10) NOT NULL DEFAULT 'USD',
    "startDate" DATE,
    "endDate" DATE,
    "content" TEXT,
    "notes" VARCHAR(1000),
    "createdById" INTEGER NOT NULL,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentOn" TIMESTAMP(3),
    "signedOn" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "crm_contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_reminders" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "remindAt" TIMESTAMP(3) NOT NULL,
    "entityType" VARCHAR(50),
    "entityId" INTEGER,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_reminders_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "crm_contracts" ADD CONSTRAINT "crm_contracts_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "crm_leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_contracts" ADD CONSTRAINT "crm_contracts_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "crm_quotations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_contracts" ADD CONSTRAINT "crm_contracts_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_reminders" ADD CONSTRAINT "crm_reminders_userId_fkey" FOREIGN KEY ("userId") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
