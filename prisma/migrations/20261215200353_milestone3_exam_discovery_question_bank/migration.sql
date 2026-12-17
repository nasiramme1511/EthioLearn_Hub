-- AlterEnum
ALTER TYPE "ExamStatus" ADD VALUE 'PENDING_REVIEW';

-- AlterTable
ALTER TABLE "Exam" ADD COLUMN     "instructions" TEXT;

-- AlterTable
ALTER TABLE "ExamAttempt" ADD COLUMN     "questionSnapshot" JSONB;

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "correctBoolean" BOOLEAN,
ADD COLUMN     "correctText" TEXT;

-- CreateIndex
CREATE INDEX "Exam_academicYearId_idx" ON "Exam"("academicYearId");

-- CreateIndex
CREATE INDEX "Exam_status_startsAt_endsAt_idx" ON "Exam"("status", "startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "Exam_universityId_departmentId_status_idx" ON "Exam"("universityId", "departmentId", "status");

-- CreateIndex
CREATE INDEX "ExamQuestion_questionId_idx" ON "ExamQuestion"("questionId");

-- CreateIndex
CREATE INDEX "Question_courseId_status_difficulty_idx" ON "Question"("courseId", "status", "difficulty");

-- CreateIndex
CREATE INDEX "Question_topicId_status_idx" ON "Question"("topicId", "status");

-- CreateIndex
CREATE INDEX "Question_type_status_idx" ON "Question"("type", "status");

-- CreateIndex
CREATE INDEX "Question_universityId_courseId_status_idx" ON "Question"("universityId", "courseId", "status");
