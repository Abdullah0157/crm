-- CreateTable
CREATE TABLE "crm_audit_logs" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "action" VARCHAR(50) NOT NULL,
    "module" VARCHAR(50) NOT NULL,
    "entityId" INTEGER,
    "entityLabel" VARCHAR(300),
    "meta" JSONB,
    "createdOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_audit_logs_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "crm_audit_logs" ADD CONSTRAINT "crm_audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "crm_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
