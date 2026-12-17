# Architecture — EthioLearn Hub

> Canonical architecture reference synced with the 2026-12-15 codebase audit (Milestones 1–3). See also `docs/ARCHITECTURE.md`.

## System shape

EthioLearn Hub is a **modular monolith** built on Next.js 16 App Router, TypeScript, Prisma 7 (`@prisma/adapter-pg`), PostgreSQL, and Redis (`ioredis` with in-memory fallback).

```
Browser
   ↓
Next.js App Router (UI route groups + /api/v1 Route Handlers)
   ↓
Application Services (src/modules/*/services)
   ↓
Domain rules (src/modules/*/domain) + Zod schemas (src/modules/*/schemas)
   ↓
Repositories (src/modules/*/repositories -> Prisma 7 Client)
   ↓
PostgreSQL (UUID PKs, UTC timestamptz(3), tenant-scoped via universityId)
```

## Implemented layers

### Cross-cutting infrastructure (`src/lib/`, `src/auth.ts`, `src/proxy.ts`)
- `src/auth.ts` & `src/app/api/auth/[...nextauth]/route.ts`: Auth.js v5 (`next-auth@5.0.0-beta.32`) with `PrismaAdapter`, JWT sessions, Credentials provider, optional Google OAuth, and `sessionInvalidatedAt` propagation.
- `src/proxy.ts`: Next.js 16 Proxy applying `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, and production `Content-Security-Policy`.
- `src/lib/auth/context.ts`: Server-side `getAuthContext()`, `requireAuth()`, `requirePermission()`, `requireUniversityScope()`, `requireDepartmentScope()`, `hasPermission()`, checking `User.status === "ACTIVE"`, `deletedAt`, and `sessionInvalidatedAt`.
- `src/lib/auth/password.ts`: Argon2id hashing/verification via `@node-rs/argon2`.
- `src/lib/db/prisma.ts`: Singleton `PrismaClient` with `@prisma/adapter-pg`.
- `src/lib/cache/rate-limit.ts`: Fixed-window rate limiter using Redis (`REDIS_URL`) with automatic in-memory `Map` fallback.
- `src/lib/validation/`: `api.ts` (`ok`, `fail`, `handle`, `parseBody`, `parseQuery`, `paginationSchema`, `paginationMeta`) and `errors.ts` (`AppError` hierarchy).
- **Planned / empty**: `src/lib/ai/`, `src/lib/payments/`, `src/lib/storage/`.

### Domain modules (`src/modules/`)
Each module follows `domain/` (types + pure rules), `schemas/` (Zod), `repositories/` (Prisma), `services/` (application use cases + authorization) and `index.ts` (public exports).

- **Implemented**: `academic`, `administration`, `analytics`, `auth`, `examinations`, `questions`, `results`, `subscriptions`.
- **Partial**: `learning` (bookmarks/progress scaffolding; materials and storage providers still pending).
- **Not yet created**: `payments`, `ai`, `notifications`.

#### Milestone 2 — academic administration
- `src/modules/administration/` owns universities, colleges, departments, programs, courses and topics.
- All admin queries apply the caller's `universityScope` / `departmentScope` at the repository level; services additionally validate parent-child consistency (college in university, department in university, topic parent in course).

#### Milestone 3 — examinations and questions
- `src/modules/examinations/domain/exam-rules.ts`: availability computation, status transitions, draft-only structural edits, publishability, reorder validation.
- `src/modules/questions/domain/question-rules.ts`: per-type answer validation, tenant+course fingerprinting, status transitions, edit locks and publishability.
- `src/modules/questions/domain/projection.ts`: `toStudentQuestionPreview` and `assertNoAnswers` strip correctness, canonical answers and explanations.
- `src/modules/examinations/repositories/exam-admin-repository.ts`: exam CRUD, status changes, question association/reorder, total-mark recalculation, course/year option helpers.
- `src/modules/questions/repositories/question-repository.ts`: admin list/detail/write queries, review records, versions, tags and source/provenance.
- `src/modules/academic/repositories/catalog-repository.ts` & `services/catalog-service.ts`: public exam discovery with filters, sorting, pagination and computed availability; also powers filter option lists.
- `src/modules/examinations/repositories/attempt-repository.ts` & `services/attempt-service.ts`: attempt creation writes `ExamAttempt.questionSnapshot`; presentation, answer checking and grading read the snapshot and use `ExamQuestion.points`.

### Authorization and tenancy

- Every admin route handler resolves `requireAuth()` and passes `AuthContext` into the service.
- Services call `requirePermission()` (`exams:read|write`, `questions:read|write|review`, `academic:*`) and `requireUniversityScope()` / `requireDepartmentScope()` before touching data.
- Repositories receive mapped scopes (`universityScope`, `departmentScope`) and include them in every `where` clause; cross-tenant IDs therefore resolve to 403/404 rather than leaking data.
- Student-facing question endpoints are public-read but restricted to `PUBLISHED`, non-deleted questions in active courses.

### Route groups (`src/app/`)
- `(marketing)`: Public catalog, category/department/course/exam discovery, question bank (`/question-bank`, `/question-bank/[questionId]`), pricing, about.
- `(auth)`: Login, registration, email verification, password reset request/confirm.
- `(student)`: Dashboard (`/dashboard`), practice mode (`/practice/[examId]`), timed exam mode (`/exam-take/[examId]`), results history (`/results`), result review (`/results/[resultId]`), with `loading.tsx` and `error.tsx`.
- `(admin)`: `/admin/universities`, `/admin/colleges`, `/admin/departments`, `/admin/programs`, `/admin/courses`, `/admin/topics`, `/admin/exams`, `/admin/exams/[examId]`, `/admin/questions`, `/admin/questions/[questionId]`.
- `(university-admin)`: University administration workspace.
- `api/v1/`: `auth/*`, `exams/*`, `questions/*`, `attempts/*`, `results/*`, `subscriptions/*`, and admin routes under `/api/v1/admin/*`. *(Missing: `openapi.json`, `materials/*`, `payments/*`, `ai/*`.)*

### Data integrity conventions

- UUID primary keys; timestamps stored as UTC `timestamptz(3)`; money as integer minor units.
- `ExamStatus`: `DRAFT | PENDING_REVIEW | PUBLISHED | ARCHIVED`; `Exam.accessPolicy`: `PUBLIC | ENROLLED | SUBSCRIPTION | INVITE_ONLY`.
- `QuestionStatus`: `DRAFT | PENDING_REVIEW | APPROVED | PUBLISHED | REJECTED | ARCHIVED`.
- `ExamQuestion` stores position and per-exam marks; `(examId, questionId)` and `(examId, position)` are uniquely constrained.
- Only `PUBLISHED` questions may be attached to an exam; only questions from the same university and course are eligible.
- `ExamAttempt.questionSnapshot` is immutable in practice (written once at start) and drives presentation and grading, preserving historical attempts after content edits.
- Discovery, association and authoring queries are backed by composite indexes added in the Milestone 3 migration.

## Testing

- Unit tests: `tests/unit/*` (grading, projections, entitlements, attempt rules, security headers, academic rules, exam rules, question rules).
- Mocked integration: `tests/integration/auth-and-protected-routes.test.ts`, `tests/integration/academic-admin-isolation.test.ts`.
- Live PostgreSQL: `tests/integration/milestone3-live-db.test.ts`, enabled with `TEST_DATABASE_URL` and skipped by default. It covers tenant isolation, answer leakage, marks/ordering, publication rules and snapshot integrity.
- Validation entry point: `npm run validate` (typecheck, lint, unit/mocked tests, production build).
