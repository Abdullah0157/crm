-- CreateTable
CREATE TABLE "crm_invoices" (
    "id" SERIAL NOT NULL,
    "invoiceNumber" VARCHAR(50) NOT NULL,
    "leadId" INTEGER NOT NULL,
    "quotationId" INTEGER,
    "status" VARCHAR(20) NOT NULL,
    "dueDate" DATE,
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
    "paidOn" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "crm_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_invoice_items" (
    "id" SERIAL NOT NULL,
    "invoiceId" INTEGER NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "serviceId" INTEGER,
    "quantity" DECIMAL(10,2) NOT NULL,
    "unitPrice" DECIMAL(18,2) NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "crm_invoice_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_sales_targets" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "targetMonth" DATE NOT NULL,
    "targetAmount" DECIMAL(18,2) NOT NULL,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'USD',
    "notes" VARCHAR(500),
    "setById" INTEGER NOT NULL,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_sales_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_commissions" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "paymentId" INTEGER NOT NULL,
    "rate" DECIMAL(5,2) NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "currency" VARCHAR(10) NOT NULL,
    "notes" VARCHAR(500),
    "setById" INTEGER NOT NULL,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_commissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_expenses" (
    "id" SERIAL NOT NULL,
    "leadId" INTEGER,
    "userId" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'USD',
    "expenseDate" DATE NOT NULL,
    "category" VARCHAR(50) NOT NULL,
    "notes" VARCHAR(500),
    "status" VARCHAR(20) NOT NULL DEFAULT 'Pending',
    "approvedById" INTEGER,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_expenses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "crm_sales_targets_userId_targetMonth_key" ON "crm_sales_targets"("userId", "targetMonth");

-- CreateIndex
CREATE UNIQUE INDEX "crm_commissions_paymentId_key" ON "crm_commissions"("paymentId");

-- AddForeignKey
ALTER TABLE "crm_invoices" ADD CONSTRAINT "crm_invoices_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "crm_leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_invoices" ADD CONSTRAINT "crm_invoices_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_invoice_items" ADD CONSTRAINT "crm_invoice_items_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "crm_invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_invoice_items" ADD CONSTRAINT "crm_invoice_items_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "crm_services"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_sales_targets" ADD CONSTRAINT "crm_sales_targets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_sales_targets" ADD CONSTRAINT "crm_sales_targets_setById_fkey" FOREIGN KEY ("setById") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_commissions" ADD CONSTRAINT "crm_commissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_commissions" ADD CONSTRAINT "crm_commissions_setById_fkey" FOREIGN KEY ("setById") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_commissions" ADD CONSTRAINT "crm_commissions_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "crm_payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_expenses" ADD CONSTRAINT "crm_expenses_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "crm_leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_expenses" ADD CONSTRAINT "crm_expenses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
