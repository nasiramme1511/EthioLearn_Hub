# EthioLearn Hub — Revised Project Plan

Last updated: 2026-12-16 (Student workspace redesign)

## Product summary

EthioLearn Hub is an exam-preparation platform for Ethiopian university students. The examination
journey — discovery, practice, timed simulation, feedback and progress — is the primary product.
It is inspired by the information architecture of ethiostudyhub.com but uses original branding,
components and code. It is a freemium modular monolith on Next.js App Router, TypeScript,
Prisma 7 and PostgreSQL.

Reference findings: `docs/REFERENCE_ANALYSIS.md`.

## Current state (Milestones 1–8 Complete; Milestone 9 code complete; student workspace redesign complete — 2026-12-16)

- Foundation, Prisma 7 multi-file schema, migrations, seed script, Auth.js route handler, `src/proxy.ts` security headers, core domain modules, versioned APIs, marketing/auth/student pages, and the administration workspaces are implemented.
- Academic hierarchy, exam discovery and management, question authoring/review, timed/practice exam flows, student results/analytics, and the learning-material library are implemented.
- Milestone 7 administration includes role-specific `/admin` workspaces, users and scoped role management, academic structure and exam/content actions, announcements, approvals, reports, audit logs, and platform settings. API and service authorization applies database-backed permissions plus university and department scope.
- Milestone 9 code work adds authentication and token hardening, API CSRF/body protections,
  production-safe rate limiting and storage configuration, nonce CSP, a database health endpoint,
  CI, and Playwright smoke tests. Production operations still require provider configuration,
  verified backups, monitoring, and an approved release process.
- The authenticated student experience is redesigned: dark-first mobile shell with responsive
  desktop sidebar, compact header (notifications, theme toggle, profile menu), real progress
  summary, exam search, real category/subject browsing (`/dashboard/browse/[category]`), recent
  study materials, premium/upgrade card, floating mobile bottom navigation, plus `/profile` and
  `/settings`. All data is server-scoped through existing modules and published catalog queries.
- Remaining product work includes CSV question import and the OpenAPI endpoint; E2E coverage now
  includes 15 Chromium tests (public smoke plus student dashboard, browsing, navigation and
  protected-route flows), while admin/content-review workflows still need E2E coverage.

## Verified technology choices

| Concern | Choice | Reason |
| --- | --- | --- |
| Framework | Next.js 16.5.1 App Router | Current stable |
| UI | React 19.3.1, Tailwind CSS 4.3.5, shadcn/ui-style Radix primitives, Lucide, Recharts | Stable, compatible |
| Language | TypeScript 6.0.3 | ESLint config compatibility |
| ORM | Prisma 7.10.1 + `@prisma/adapter-pg` | Required major version |
| Auth | Auth.js 5 beta (`next-auth@5.0.0-beta.32`) + `@auth/prisma-adapter@2.11.3` | Supported App Router integration |
| Passwords | `@node-rs/argon2` Argon2id | Prebuilt native, no plaintext |
| Verification email | Nodemailer 8.0.11 + `@types/nodemailer` 8.0.2 | SMTP delivery for registration verification links |
| Validation | Zod 4.6.7 | API + forms |
| Tests | Vitest 5.1.2, React Testing Library, Playwright 1.58.2 | Required |
| Local infra | Docker Compose PostgreSQL 17 + Redis 7 (`ioredis`) | Required |

## Implementation order & status

| # | Deliverable | Status | Notes |
| --- | --- | --- | --- |
| 0 | Foundation: scaffold, tooling, Docker, Prisma 7, schema, seed, auth/permission services | **Done** | Auth.js handler & `src/proxy.ts` security headers wired |
| 1 | Public homepage and navigation | **Done** | `(marketing)/page.tsx`, `SiteHeader`, `SiteFooter` |
| 2 | Exam category discovery | **Done** | `(marketing)/categories/[category]`, `(marketing)/exams` |
| 3 | Department and course browsing | **Done** | `(marketing)/departments/[departmentId]`, `(marketing)/courses/[courseId]` |
| 4 | Examination details | **Done** | `(marketing)/exams/[examId]` |
| 5 | Practice mode | **Done** | `(student)/practice/[examId]` + `/api/v1/attempts/*` |
| 6 | Timed exam mode | **Done** | `(student)/exam-take/[examId]` + server deadline & submit |
| 7 | Result and feedback pages | **Done** | `/results`, `/results/[resultId]`, `ResultReview`, `result-service.ts` |
| 8 | Student dashboard | **Done** | `/dashboard` + `dashboard-service.ts` + `ScoreTrendChart` |
| 9 | Question management admin | **Done** | `(admin)/admin/questions`, `/api/v1/admin/questions/*`, review workflow, `Exam` question association |
| 10 | Learning material library | **Done** | `/materials`, admin materials, storage abstraction, approval workflow, premium entitlement checks |
| 11 | Freemium subscriptions & payments | **Done** | Configurable plans, atomic quotas, expiration/history/cancellation, disabled-by-default Chapa checkout/callback/webhook verification, billing UI |
| 12 | AI assistance | **Done** | Disabled-by-default OpenAI-compatible provider, entitlement quotas, conversations, study actions, and non-official response labeling |
| 13 | University administration | **Done** | `(university-admin)` workspace + `/api/v1/admin/universities/*`, university and department scoping |
| 14 | Testing, OpenAPI, and deployment | **In progress** | CI and Playwright smoke tests are added; OpenAPI remains pending |
| 15 | Milestone 7 administration workspaces | **Done** | Role-specific dashboards, scoped admin actions/reports, audit controls, authorization and live-DB tests |
| 16 | Milestone 8 subscriptions, payments, and AI | **Done** | Plan editor, secure Chapa abstraction, provider-verified activation, AI assistant UI/API, quota-safe practice and AI usage |
| 17 | Milestone 9 security, performance, CI, and readiness | **Code complete; operational readiness pending** | Hardened auth, tokens, Origin/CSP, bounded bodies/uploads, Redis/R2 requirements, write/download limits, health endpoint, CI and Playwright smoke suite; see `docs/PRODUCTION_READINESS.md` |
| 18 | Registration verification delivery and login recovery | **Done; SMTP operations pending** | SMTP verification email, rate-limited resend flow, explicit configuration errors, safer Auth.js failure handling, and verified local registration-to-dashboard flow |
| 19 | Student experience redesign | **Done** | Dark mobile-first dashboard, real progress/category counts, exam search, subject browse (`/dashboard/browse/[category]`), bottom nav, header actions, `/profile`, `/settings`, notifications module |
| 20 | Student routing, registration and sign-in follow-up | **Done** | `/materials` moved into the student shell, authenticated `/` redirect, student shell route/theme sync, full registration validation and verification UX, safe login errors/callback URLs, same-origin sign-out, live-DB and Playwright auth/routing regression coverage |

## Rules

- Real backend services for every feature; no decorative buttons or fabricated counts.
- Only `PUBLISHED` questions in published exams; never reveal answers before submission.
- Seed content is explicitly labelled original sample practice content, never "official past exam".
- No real payments, deployment or Git push without explicit approval.
- Validate after each milestone: `npm run validate` (typecheck, lint, unit tests, build).

## Validation log

- **2026-12-17 (Student routing, registration and sign-in follow-up)**:
  - Root causes fixed: `/materials` still lived in the `(marketing)` route group, so it inherited
    public navigation/footer chrome and light route theming; authenticated `/` still rendered the
    public homepage; registration had no shared email normalization/confirm-password schema and
    used plain password inputs; login surfaced only generic Auth.js failures; verification
    success did not return users prominently to sign-in; sign-out relied on Auth.js's absolute
    `AUTH_URL` redirect and left the actual origin (observed on the port-3002 dev server when
    `AUTH_URL` was `http://localhost:3000`).
  - Changes: moved `/materials` and `/materials/[materialId]` (including the reader wrapper) into
    the `(student)` group with `materials` added to the root theme script and
    `ThemeRouteSync`; authenticated `/` now redirects to `/dashboard`; added shared
    `src/modules/auth/domain/email.ts` normalization, `confirmPassword` schema/UI validation,
    `PasswordInput` visibility toggles, and validation-only confirm password handling; added
    status-specific safe credential failure codes and detailed server-only results while keeping
    unknown/wrong/deleted accounts generic; added safe same-origin `safeCallbackUrl` handling;
    preserved secure single-use expiring verification tokens and development-only token display;
    added a prominent verified-success sign-in link; replaced absolute sign-out redirects with a
    shared server action that clears the session and redirects relatively to `/`.
  - Tests added/updated: unit coverage for auth validation, callback URL safety, account token
    security and credential reasons; live-database integration flow
    (`tests/integration/registration-auth-flow.test.ts`); Playwright routing/shell and
    registration/verification/sign-in journeys with isolated E2E test-created accounts.
  - `npm run validate`: PASS. TypeScript 0 errors; ESLint 0 errors (1 pre-existing warning in
    `.kilo-signin-test.mjs`); Vitest 30 files passed, 3 skipped (143 passed, 12 skipped);
    Next.js production build succeeded.
  - `TEST_DATABASE_URL=… npx vitest run tests/integration/registration-auth-flow.test.ts`: PASS
    (1 file, 7 tests). Cleanup verified: 0 `reg-%@example.test` users remain.
  - `npm run test:e2e`: PASS — 26 Chromium tests. New `routing-and-shell.spec.ts` covers logged-out
    public vs protected routes, authenticated `/` → `/dashboard`, student shell/no marketing
    footer/dark theme on `/dashboard`, `/materials`, `/results`, `/profile`, `/settings` at mobile
    and desktop widths, bottom-nav destinations/active states, sign-out to the same origin, and
    unchanged student/admin `/admin` behavior. New `registration-journey.spec.ts` covers form
    validation and visibility toggles, pending registration, duplicate blocking, premature login
    rejection, single-use verification and reuse rejection, malformed tokens, wrong-password
    generic errors, verified login to `/dashboard`, suspended/deleted/unknown account handling.
  - E2E rate limits use an isolated Redis logical database (15) cleared by global setup; the
    development Redis database and PostgreSQL data were not reset. Test-created `%@example.test`
    users and tokens were removed (0 rows remaining). The local sample student credential was
    restored to the documented seed value after an earlier local password-reset test changed it;
    the account remains active and verified. No schema changes, production data access, payment
    calls, deployment, or Git push occurred. SMTP delivery was not exercised (no SMTP host
    locally); the development-only verification link display was used.
  - Live app check on `http://localhost:3002`: PASS — disposable user registration → pending login
    rejection → dev verification → reuse rejection → wrong-password rejection → verified login to
    `/dashboard` → authenticated `/` redirect → `/materials`, `/results`, `/profile` shell and
    dark theme without marketing footer or overflow → settings/header sign-out returns to
    `http://localhost:3002/` and protected routes redirect to sign-in. Disposable user and audit
    rows were removed.
  - Admin note: existing role-based `/admin` guards are unchanged; platform-admin login still
    lands on the safe `/dashboard` destination and can open `/admin`, covered by E2E.

- **2026-12-16 (Student workspace redesign)**:
  - `npm run validate`: PASS. TypeScript passed with 0 errors; ESLint passed with 0 errors and one
    pre-existing unused-variable warning in `.kilo-signin-test.mjs`; Vitest passed 28 files with
    2 opt-in live-database files skipped (122 passed, 5 skipped); Next.js 16.5.1 production build
    succeeded.
  - `npm run test:e2e`: PASS — 15 Chromium tests (6 public smoke/security tests and 9 student
    experience tests) against the local seeded sample database and built app on
    `127.0.0.1:3100`. Covered mobile dashboard/categories/bottom nav without horizontal overflow,
    theme default and persistence, notifications/profile menu/sign out, category browse search
    and filters, freshman/entrance subject navigation, real exam search, bottom-nav destinations,
    unauthenticated redirects for `/dashboard`, `/dashboard/browse/*`, `/profile`, `/settings`,
    and desktop sidebar/responsive layout.
  - The E2E global setup signs in once and reuses storage state to stay within the credential
    login rate limit. Observed a pre-existing cold-start behavior in the production `next start`
    rate-limiter: the first credential request can fail while the Redis client opens its lazy
    connection; the E2E setup retries once. No backend rate-limit code was changed.
  - No schema changes, payment calls, deployment, production data access, or Git push occurred.

- **2026-12-16 (Authentication registration and verification fix)**:
  - `npm run validate`: PASS. TypeScript passed; ESLint exited successfully with one pre-existing
    unused-variable warning in `.kilo-signin-test.mjs`; Vitest passed 27 files / 115 tests with
    2 opt-in live-database files skipped (5 tests skipped); production build passed.
  - Local PostgreSQL browser flow: PASS — register a unique disposable user, verify its email
    using the local development link, sign in through Auth.js, verify the authenticated session,
    and load `/dashboard`. The disposable user and its test audit rows were removed afterward.
  - Database confirmation: 8 original users remain, including 2 still-pending accounts; no
    password hashes are missing, no test accounts remain, and the sample student account is
    active, verified, unlocked, and accepts its configured sample password. SMTP delivery was
    not exercised because no SMTP host is configured locally.
  - No production data was accessed, no existing account was auto-verified, and no deployment
    or Git push occurred.
  - Added Nodemailer 8.0.11 and `@types/nodemailer` 8.0.2; no existing dependency versions were
    upgraded intentionally.
- **2026-12-16 (Milestone 9 — security hardening and readiness preparation)**:
  - `npx prisma validate`: PASS.
  - `npm run db:migrate:deploy` and `npm run db:seed`: PASS against an isolated, disposable
    PostgreSQL 17 container; all 8 migrations applied and sample content seeded. No production
    database was accessed.
  - `npm run validate`: PASS with the disposable database enabled; typecheck, lint, 27 Vitest
    files / 106 tests, and production build all passed. Live PostgreSQL integration tests ran.
  - `npm run test:e2e`: PASS after the final audit-log changes (5 Chromium smoke tests; mobile viewport, pricing/payment notice,
    unauthenticated dashboard redirect, nonce CSP, and database health).
  - No payment/AI provider calls, production migrations, deployment, or Git push occurred.
    Vitest reported its existing jsdom-worker performance advisory and a `pg` query-concurrency
    deprecation warning; production build completed without the prior filesystem tracing warning.
  - Operational blockers and coverage limits are documented in `docs/PRODUCTION_READINESS.md`.

- **2026-12-16 (Milestone 8 — subscriptions, payments, and AI)**:
  - `npm run db:generate`: PASS (Prisma Client 7.10.1 regenerated).
  - `npm run validate`: PASS (typecheck, ESLint, unit/integration tests, production build).
  - Tests: 21 files passed, 2 opt-in live-database files skipped; 88 passed and 5 skipped.
  - The live-database suites require `TEST_DATABASE_URL`; the payment-plan migration was not
    applied. No Chapa transactions or AI provider requests were made.
  - Build emitted the existing Turbopack filesystem tracing warning from
    `src/lib/storage/local-storage.ts`; Vitest also printed its jsdom worker performance advisory.
  - Payment and AI defaults remain disabled in `.env.example`; no provider credentials were added.
- **2026-12-16 (Milestone 7 — administration workspaces)**:
  - `npm run validate`: PASS (typecheck, lint, test, production build).
  - Tests: 17 files passed, 2 live-database suites skipped; 68 passed and 5 skipped.
  - The live PostgreSQL suites require `TEST_DATABASE_URL` and were not run in this environment.
  - Build emitted one existing Turbopack tracing warning for dynamic filesystem access in `src/lib/storage/local-storage.ts`.
- **2026-12-16 (Milestone 6)**:
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors, 0 warnings)
  - `npm run test`: PASS (16 files / 61 tests passed; `tests/integration/milestone3-live-db.test.ts` 4 tests skipped — no live DB)
  - `npm run build`: PASS (Next.js 16.5.1 Turbopack build succeeded)
- **2026-12-15 (Milestone 2 — academic hierarchy administration)**:
  - Migration `20261215230000_academic_admin_hierarchy` applied.
  - `npm run typecheck` and `npm run test` (28 tests) passed.
- **2026-12-15 (Milestone 3 — examination discovery & question bank)**:
  - Migration `20261215200353_milestone3_exam_discovery_question_bank` applied.
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors, 0 warnings)
  - `npm run test`: PASS (10 files passed, 1 live-DB suite skipped; 44 passed, 4 skipped)
  - `TEST_DATABASE_URL=… npx vitest run tests/integration`: PASS (3 files, 13 tests)
  - `npm run build`: PASS (Next.js 16.5.1 Turbopack build succeeded)
  - Non-blocking warnings: jsdom pool advisory in Vitest; `pg` concurrent `client.query()` deprecation notice in live-DB teardown.

## Version choices for Milestone 3

No packages were added, removed or upgraded. The milestone reuses the existing Prisma 7, Zod 4, Vitest 5 and Next.js 16 versions recorded above.
