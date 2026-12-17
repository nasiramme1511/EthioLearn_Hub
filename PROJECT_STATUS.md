# Project Status — EthioLearn Hub

Updated: 2026-12-17 (Student routing, registration and sign-in follow-up)

## Summary

Milestones 1–7 are complete:
- **Milestone 1**: Build stabilization, Auth.js route handler, Next.js 16 `src/proxy.ts` security headers, and `/dashboard`, `/results`, `/results/[resultId]`.
- **Milestone 2**: Database-driven academic hierarchy (`University → College → Department → Program → Course → Topic`), `DEPARTMENT_ADMIN` + `academic:publish` RBAC, university & department isolation (`requireUniversityScope`, `requireDepartmentScope`), `/api/v1/admin/*` CRUD endpoints, and `/admin/*` UI.
- **Milestone 3**: Extended examination discovery (`/exams`, `/exams/[examId]`), public question bank browsing (`/question-bank`, `/question-bank/[questionId]`), admin examination & question bank management (`/admin/exams/*`, `/admin/questions/*`), and question snapshot preservation.
- **Milestone 4**: Hardened Practice Mode (topic-based practice via `topicId`, immediate feedback, explanations, progress saving, restart) and Timed Exam Mode (server-controlled deadlines, `serverNow` clock-skew-adjusted countdown, guarded autosave with `expectedRevision` & `validateAttemptAnswer`, review flags, controlled short-answer resume, manual & automatic expiry submission, and transactional grading).
- **Milestone 5**: Completed student results, performance analytics, and dashboard (`/dashboard`, `/results`, `/results/[resultId]`) with real examination history, average performance, total exam time, recent activity, bookmarks, learning progress, topic-level performance, and improvement recommendations.
- **Milestone 6**: Implemented Study Materials & PDF Resource Library (`/materials`, `/materials/[materialId]`, `/admin/materials`), `StorageProvider` abstraction (`LocalStorageProvider` + `R2StorageProvider`), PDF validation (MIME, `%PDF-` signature, 25 MB limit), premium entitlement enforcement (`materials.premium`), bookmarks, download/preview history (`MATERIAL_READ`), and browser Cache API offline saving.
- **Milestone 7**: Built role-specific administration workspaces for Super Administrators, University Administrators, Department Administrators, Content Managers, and Exam Moderators. Administrative routes and services enforce server-side permissions and tenant/department scope; user lists, approval queues, reports, announcements, and audit access are filtered or denied according to scope. Added scoped role assignment UI, real database statistics, authorization tests, and an opt-in live PostgreSQL integration test.
- **Milestone 8**: Added database-configurable Free/Premium plans and a central-admin plan editor, server-authoritative entitlement and atomic usage quotas, persisted subscription expiry/history, checkout and end-of-term cancellation workflows, and a Chapa provider abstraction. Payment callbacks/webhooks require server-side transaction verification and webhook signature validation before subscription activation. Added an optional AI study assistant with plan quotas, owner-scoped conversation persistence, study actions, and explicit non-official labeling.
- **Milestone 9**: Hardened credential login, token consumption, API Origin checks, CSP, JSON and upload body sizes, production rate limits and storage configuration. Added a database health endpoint, rate limits for admin/attempt/subscription/material mutations, bounded R2 request timeouts, a read-only CI workflow, and five Playwright Chromium smoke tests. See [the production-readiness report](./docs/PRODUCTION_READINESS.md) for limitations.
- **Authentication registration fix**: Confirmed local registered accounts were left in
  `PENDING_VERIFICATION` with unconsumed verification tokens, which credentials login correctly
  rejects. Registration already hashed passwords with Argon2id and login verified with the same
  algorithm; the local database showed no missing password hashes. The actual delivery defect was
  that registration never sent verification email: only local development received a displayed
  token, while staging/production returned no token and had no sender.

  Added SMTP delivery with pre-registration configuration checks, non-enumerating rate-limited
  resend, development-only token display, improved registration/verification feedback, and
  distinct safe handling for credential rejection versus Auth.js service failures. Login uses a
  canonical same-origin callback and replaces the login history entry. Email verification remains
  mandatory; no production account is auto-verified.

  The local browser flow completed registration → email verification → Auth.js credentials login
  → authenticated session → `/dashboard`. The unique test account and its audit rows were
  removed. The existing sample student was checked independently and remains active, verified,
  unlocked, with a matching stored Argon2id password hash.

- **Student workspace redesign**: Redesigned authenticated student experience in the dark-first
  mobile shell with responsive desktop sidebar, compact header (notifications, theme toggle,
  profile dropdown), real progress card (average score, completed exams, study time, tracked
  learning progress), personalized first-name greeting, exam search using the existing exams API,
  category cards with real published exam/subject counts, subject browsing at
  `/dashboard/browse/[category]` with search and All Subjects / With Exams filters, recent study
  materials, entitlement-aware Premium card, floating bottom navigation, and new `/profile` and
  `/settings` routes. Added a user-scoped notifications module and real-data empty states; no
  fabricated scores, counts, hours or notifications.

- **Routing and auth follow-up**: Moved `/materials` into the authenticated student shell,
  redirects authenticated `/` to `/dashboard`, and aligns theme synchronization with all student
  routes. Registration now validates name/email/password/confirm-password with shared email
  normalization, visibility toggles and clear field errors; verification tokens remain hashed,
  expiring, single-use and development-only for local display. Login returns safe status-specific
  messages only after the password matches (unverified/suspended/locked/rate-limited), stays
  generic for unknown/wrong/deleted accounts, sanitizes callback URLs, and sends students to
  `/dashboard`. Sign-out now clears the session and redirects relatively so it stays on the
  current origin even when `AUTH_URL` differs from the port being browsed. Admin route guards are
  unchanged.

## Validation Status (as of 2026-12-17)

### Routing, registration and sign-in follow-up validation (2026-12-17)

| Check | Command | Result | Details |
| --- | --- | --- | --- |
| Consolidated validation | `npm run validate` | **PASS** | TypeScript 0 errors; ESLint 0 errors (1 pre-existing warning in `.kilo-signin-test.mjs`); Vitest 30 files passed / 3 skipped (143 passed, 12 skipped); Next.js production build passed. |
| Live-database auth integration | `TEST_DATABASE_URL=… npx vitest run tests/integration/registration-auth-flow.test.ts` | **PASS** | 7 tests passed covering normalized pending registration, hashed secrets, duplicates, pending login rejection, invalid/expired/reused tokens, verified login, suspended/deleted rejection. Cleanup verified 0 test users remain. |
| Browser E2E | `npm run test:e2e` | **PASS** | 26 Chromium tests: 6 public smoke/security, 9 student experience, 7 routing/shell (mobile + desktop, sign-out origin, admin unchanged), 4 registration/verification/sign-in journey. |
| Live local app | Browser on `http://localhost:3002` | **PASS** | Registration → pending rejection → dev verification → reuse rejection → wrong password rejection → verified login to `/dashboard`; authenticated `/` redirect; student shell on `/materials`, `/results`, `/profile`; mobile bottom nav without overflow; sign-out returns to `http://localhost:3002/`. Disposable account removed. |

E2E tests use an isolated Redis logical database (15) for rate-limit buckets so runs are
repeatable without resetting the development Redis database or PostgreSQL. SMTP delivery remains
unverified locally because no SMTP host is configured; development token display was exercised.
No schema changes, production data access, payment calls, deployment or Git push occurred.

Authentication fix validation:

| Check | Command / flow | Result | Details |
| --- | --- | --- | --- |
| Consolidated validation | `npm run validate` | **PASS** | TypeScript, ESLint, 27 Vitest files (115 passed, 5 skipped across 2 opt-in DB files), and production build. ESLint emitted one unrelated existing warning in `.kilo-signin-test.mjs`. |
| Real local database auth | Browser on local app + PostgreSQL | **PASS** | Unique registration, dev email verification, Auth.js sign-in/session, dashboard render; disposable test account/audit rows removed. |
| Existing database/sample account | Read-only Prisma diagnostic | **PASS** | 8 existing users remain; 2 unverified pending accounts remain pending; no test account remains. Sample student is active/verified/unlocked and its stored hash matches the documented sample credential. |
| SMTP transport | Mocked unit tests | **PASS** | Link construction, HTML escaping, missing configuration errors. Live SMTP delivery was not tested because the local environment has no SMTP host. |

Executed with Node `v24.22.3`:

| Check | Command | Result | Details |
| --- | --- | --- | --- |
| TypeScript | `npm run typecheck` | **PASS** | 0 errors |
| Lint | `npm run lint` | **PASS** | 0 errors, 0 warnings |
| Unit & Integration Tests | `npm run test` | **PASS (with live-DB tests skipped)** | 21 files passed, 2 skipped; 88 passed and 5 skipped. Live PostgreSQL suites require `TEST_DATABASE_URL`. |
| Production Build | `npm run build` | **PASS** | Next.js 16.5.1 Turbopack build succeeded; one filesystem tracing warning from `src/lib/storage/local-storage.ts`. |

Milestone 8 validation (`npm run validate`) passed: 21 test files passed, 2 opt-in live-database
files skipped, 88 tests passed and 5 skipped. The new payment-plan migration is not applied; no
provider transactions or AI requests were made. See `PROJECT_PLAN.md` for the validation log.

Milestone 9 validation used a newly created disposable PostgreSQL 17 container:

| Check | Command | Result | Details |
| --- | --- | --- | --- |
| Prisma schema | `npx prisma validate` | **PASS** | Schema validated |
| Disposable migrations and seed | `npm run db:migrate:deploy`; `npm run db:seed` | **PASS** | All 8 migrations and original sample seed content |
| Consolidated validation | `npm run validate` | **PASS** | Typecheck, lint, 27 Vitest files / 106 tests, production build |
| Browser E2E | `npm run test:e2e` | **PASS** | 5 Chromium smoke tests after final audit-log changes, including 390px mobile layout and nonce CSP |

No production database was accessed or migrated. No payments, AI provider calls, deployments, or
Git pushes were performed. Non-blocking test advisories and remaining production tasks are
recorded in [the production-readiness report](./docs/PRODUCTION_READINESS.md).


### Student workspace redesign validation (2026-12-16)

| Check | Command | Result | Details |
| --- | --- | --- | --- |
| Consolidated validation | `npm run validate` | **PASS** | TypeScript 0 errors; ESLint 0 errors (1 pre-existing warning in `.kilo-signin-test.mjs`); Vitest 28 files passed / 2 live-DB files skipped (122 passed, 5 skipped); production build passed. |
| Unit tests | `npm run test` | **PASS** | Added `tests/unit/student-dashboard.test.ts` (greeting/time formatting, subject filtering and abbreviations, user-scoped notification service). |
| Browser E2E | `npm run test:e2e` | **PASS** | 15 Chromium tests: 6 public smoke/security + 9 student flows covering dashboard, theme toggle, notifications/profile/sign out, category and subject browsing, exam search, bottom nav, desktop layout, and unauthenticated redirects. |

Student E2E tests sign in once in `tests/e2e/global-setup.ts` and reuse saved browser storage
state to avoid credential rate-limit exhaustion. On a freshly started production server, the
pre-existing lazy Redis rate-limit client can fail the first credential request; the setup retries
once (documented as a remaining backend hardening item). No real payment, SMTP, AI provider,
deployment or Git push actions were performed.

## Remaining Work

- Configure and verify a real SMTP service in each deployed environment; until then, production
  registration intentionally fails before account creation. Live delivery was not exercised.
- Password-reset token delivery by email remains outside this registration/verification fix.
- The two pre-existing local pending accounts were deliberately not verified or altered; they can
  use the new resend flow to obtain a fresh development link.
- Run the live PostgreSQL integration suites (`milestone3-live-db.test.ts` and `admin-workspace-live-db.test.ts`) against a disposable test database after applying migrations. (The registration/auth live-DB flow test has been run against the local database with verified cleanup.)
- Apply the payment-plan migration to an explicitly authorized test database and run the
  opt-in live-database suites.
- CSV question import and an OpenAPI JSON endpoint.
- Expand the current E2E suite to cover additional administrator/content-review workflows and
  add broader accessibility/device audits beyond the covered mobile/desktop student routes;
  `/admin` access and role guards are covered for student/admin, and login currently lands
  platform admins on `/dashboard` before `/admin` navigation.
- Configure and verify SMTP delivery in a non-local environment; registration-to-verification
  was verified locally using the development-only token link.
- Harden the production rate-limiter Redis client warm-up so the first credential request after a
  server start succeeds without relying on a connection retry.
- Configure and verify production backups, restore procedures, error monitoring, log retention,
  trusted ingress IP forwarding, Redis, R2, SMTP, and any authorized provider credentials.
- Review production migration plans and apply only after explicit approval and a verified backup.
