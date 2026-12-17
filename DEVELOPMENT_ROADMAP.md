# Development Roadmap — EthioLearn Hub

Updated: 2026-12-16 (Milestone 7 administration complete)

## Milestone 1: Stabilize Build, Auth Wiring & Core Student Pages — **DONE (2026-12-15)**
1. Fixed JSX syntax error and `WeakTopic` mismatch in `src/app/(student)/results/[resultId]/result-review.tsx`, plus `limit` type in `src/modules/analytics/services/dashboard-service.ts`.
2. Added `src/app/api/auth/[...nextauth]/route.ts` exporting `{ GET, POST } = handlers`.
3. Added `src/proxy.ts` for security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, production `CSP`).
4. Updated `src/app/(student)/layout.tsx` to validate active session via `getAuthContext()`.
5. Gated the dev password hint in `src/app/(auth)/login/login-form.tsx` to `process.env.NODE_ENV === "development"`.
6. Implemented `/dashboard`, `/results`, `/results/[resultId]`, `loading.tsx`, and `error.tsx`.
7. Added unit and mocked integration tests in `tests/unit/` and `tests/integration/`; `npm run validate` passes.

## Milestone 2: Academic Hierarchy Administration — **DONE (2026-12-15)**
1. Implemented `src/modules/administration/` repositories/services/schemas for universities, colleges, departments, programs, courses and topics.
2. Built `(admin)` workspaces at `/admin/universities`, `/admin/colleges`, `/admin/departments`, `/admin/programs`, `/admin/courses`, `/admin/topics`.
3. Added `/api/v1/admin/*` routes with `academic:read|write|publish` permission checks and mandatory `requireUniversityScope` / `requireDepartmentScope` enforcement.
4. Implemented `(university-admin)` workspace and `/api/v1/admin/universities/[id]/admins`.
5. Migration `20261215230000_academic_admin_hierarchy` applied; scope-isolation integration tests added.

## Milestone 3: Examination Discovery & Question Bank Improvements — **DONE (2026-12-15)**
1. Extended exam discovery with keyword search, university/college/department/program/course/year/access/availability filters, duration and question-count sorting, pagination, and filter option endpoints.
2. Added computed `availability` (`AVAILABLE | UPCOMING | CLOSED | NOT_PUBLISHED`) and exam instructions to detail pages; disabled attempt buttons for closed/upcoming exams.
3. Added admin examination management: create/edit drafts, academic associations, type/category, duration, pass mark, access policy, window, instructions, review submit, publish/unpublish/archive/restore.
4. Added exam↔question association: add/remove/reorder, per-question marks recalculated into `Exam.totalMarks`, duplicate prevention, same-university/same-course enforcement, and draft-only structural edits.
5. Added structured question bank: single-choice, multiple-select, true/false and short-answer questions with answer validation, course/topic links, difficulty, points, tags, source/provenance and explanations.
6. Added question review workflow `DRAFT → PENDING_REVIEW → APPROVED → PUBLISHED` plus reject/archive/restore and reviewer comments.
7. Added answer-safe student question bank (`/question-bank`, `/question-bank/[questionId]`) and `/api/v1/questions*`; projections exclude correctness, canonical answers and explanations.
8. Added `ExamAttempt.questionSnapshot` and snapshot-backed presentation/checking/grading so later content edits do not alter an in-flight or historical attempt.
9. Added Zod schemas, `{ success, data, meta }` API responses, pagination, transactions, and discovery/association indexes.
10. Added unit tests (`exam-rules`, `question-rules`) and a live-PostgreSQL integration suite covering tenant isolation, answer leakage, marks/ordering, publication rules and snapshot integrity.

## Milestone 4: Learning Materials & Storage Abstraction — **DONE**
1. Implemented `src/lib/storage/` (local development provider + Cloudflare R2 provider).
2. Completed material records, file upload/access, bookmarks, download history, and `/api/v1/materials`.
3. Built `/materials` and `/admin/materials` with entitlement, approval, and scope enforcement.

## Milestone 5: Payments (Chapa), AI Assistance & Notifications — **IN PROGRESS**
1. Implement `src/lib/payments/` (Chapa provider with signature verification + idempotent `PaymentEvent` handling) and `/api/v1/payments/*`.
2. Implement `src/lib/ai/` (provider abstraction, quota enforcement via `consumeFeature`, labelled AI output) and `/api/v1/ai/*`.
3. Implement notifications and support tickets.

## Milestone 7: Administration Workspaces — **DONE (2026-12-16)**
1. Added role-specific Super Administrator, University Administrator, Department Administrator, Content Manager, and Exam Moderator workspace dashboards.
2. Enforced permission, university, and department scope for administrative reads and mutations; applied scope to user lists and report aggregates.
3. Added permission-filtered approval results, scoped role assignment controls, live database statistics, audit-aware actions, and responsive workspace shortcuts.
4. Added mocked authorization tests and a live-PostgreSQL integration suite for department user isolation and report aggregates.

## Hardening / release tasks (parallel)
1. Add CSV bulk import for questions with validation and duplicate reporting.
2. Add `src/app/api/v1/openapi.json/route.ts`.
3. Add Playwright E2E smoke tests in `tests/e2e/`.
4. Add Playwright + live-DB suites to CI, and document the `TEST_DATABASE_URL` workflow.
