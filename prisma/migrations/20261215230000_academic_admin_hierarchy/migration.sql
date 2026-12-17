-- AlterEnum
ALTER TYPE "RoleKey" ADD VALUE IF NOT EXISTS 'DEPARTMENT_ADMIN';

-- AlterTable: UserRole department scoping
ALTER TABLE "UserRole" ADD COLUMN "departmentId" UUID;
DROP INDEX IF EXISTS "UserRole_userId_roleId_universityId_key";
CREATE UNIQUE INDEX "UserRole_userId_roleId_universityId_departmentId_key" ON "UserRole"("userId", "roleId", "universityId", "departmentId");
CREATE INDEX "UserRole_userId_roleId_idx" ON "UserRole"("userId", "roleId");
CREATE INDEX "UserRole_departmentId_idx" ON "UserRole"("departmentId");
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable: Academic hierarchy status, descriptions, and topic ordering
ALTER TABLE "University" ADD COLUMN "description" TEXT;

ALTER TABLE "College" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX "College_universityId_isActive_idx" ON "College"("universityId", "isActive");

ALTER TABLE "Department" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX "Department_universityId_isActive_idx" ON "Department"("universityId", "isActive");

ALTER TABLE "Program" ADD COLUMN "description" TEXT;
ALTER TABLE "Program" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX "Program_universityId_isActive_idx" ON "Program"("universityId", "isActive");

ALTER TABLE "Course" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX "Course_universityId_isActive_idx" ON "Course"("universityId", "isActive");

ALTER TABLE "Topic" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Topic" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX "Topic_courseId_position_idx" ON "Topic"("courseId", "position");
