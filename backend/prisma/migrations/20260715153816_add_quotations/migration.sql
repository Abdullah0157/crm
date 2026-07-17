-- CreateTable
CREATE TABLE "crm_quotations" (
    "id" SERIAL NOT NULL,
    "quotationNumber" VARCHAR(50) NOT NULL,
    "leadId" INTEGER NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "validUntil" DATE,
    "subTotal" DECIMAL(18,2) NOT NULL,
    "taxPercent" DECIMAL(5,2),
    "taxAmount" DECIMAL(18,2) NOT NULL,
    "discount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(18,2) NOT NULL,
    "currency" VARCHAR(10) NOT NULL,
    "notes" VARCHAR(1000),
    "termsConditions" VARCHAR(2000),
    "createdById" INTEGER NOT NULL,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentOn" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "crm_quotations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_quotation_items" (
    "id" SERIAL NOT NULL,
    "quotationId" INTEGER NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "serviceId" INTEGER,
    "quantity" DECIMAL(10,2) NOT NULL,
    "unitPrice" DECIMAL(18,2) NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "crm_quotation_items_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "crm_quotations" ADD CONSTRAINT "crm_quotations_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "crm_leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_quotations" ADD CONSTRAINT "crm_quotations_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_quotation_items" ADD CONSTRAINT "crm_quotation_items_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "crm_quotations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_quotation_items" ADD CONSTRAINT "crm_quotation_items_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "crm_services"("id") ON DELETE SET NULL ON UPDATE CASCADE;
