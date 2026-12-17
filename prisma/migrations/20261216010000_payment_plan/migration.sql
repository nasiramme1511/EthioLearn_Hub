ALTER TABLE "Payment" ADD COLUMN "planId" UUID;

CREATE INDEX "Payment_planId_idx" ON "Payment"("planId");

ALTER TABLE "Payment"
ADD CONSTRAINT "Payment_planId_fkey"
FOREIGN KEY ("planId") REFERENCES "Plan"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
