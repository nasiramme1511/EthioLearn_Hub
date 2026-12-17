-- AlterTable
ALTER TABLE "AttemptAnswer" ADD COLUMN     "feedbackRevealedAt" TIMESTAMPTZ(3),
ADD COLUMN     "revision" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "AttemptAnswer_attemptId_revision_idx" ON "AttemptAnswer"("attemptId", "revision");
