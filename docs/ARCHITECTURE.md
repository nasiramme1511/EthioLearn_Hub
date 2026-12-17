# Architecture — EthioLearn Hub

## System shape

EthioLearn Hub is a **modular monolith**: one Next.js application containing all HTTP endpoints
and UI workspaces, with business logic separated into bounded modules. This keeps deployment
simple on Vercel while preserving clear ownership boundaries.

```
Browser / PWA
   ↓
Next.js App Router (UI route groups + /api/v1 Route Handlers)
   ↓
Application services (src/modules/*/services)
   ↓
Repositories (Prisma 7 client + @prisma/adapter-pg)
   ↓
PostgreSQL (tenant-scoped rows, transaction boundaries)
```

Cross-cutting infrastructure (`src/lib`):

- `db` — singleton Prisma client, tenant scope helpers, transaction helpers.
- `auth` — Auth.js configuration, password hashing, session validation.
- `permissions` — role/permission catalogue and server-side authorization.
- `cache` — Redis client with safe in-memory fallback for local development.
- `validation` — shared Zod primitives and API response helpers.
- `storage`, `payments`, `ai` — provider abstractions with safe no-op/test modes.

## Route groups

| Group | Purpose | Access |
| --- | --- | --- |
| `(marketing)` | Landing, pricing, public info | Public |
| `(auth)` | Login, registration, verification, password reset | Public / token-bound |
| `(student)` | Student workspace | `STUDENT` and elevated roles |
| `(admin)` | Central platform administration | Global admin permissions |
| `(university-admin)` | University-scoped administration | University admin with explicit scope |
| `api/v1` | Versioned REST API | Auth + permission + rate limit per endpoint |

## Module contract

Each module under `src/modules/<name>/` contains:

- `domain/` — entities, enums, invariants (no framework imports where possible).
- `services/` — use cases and authorization decisions.
- `repositories/` — all database access for the module.
- `schemas/` — Zod request/response contracts.
- `components/` — module-specific UI where appropriate.
- `index.ts` — public surface.

Route handlers must be thin: parse → validate → call service → format response. React components
must not contain authorization, grading or entitlement logic.

## Request lifecycle

1. Middleware adds security headers and coarse route protection.
2. Route handler validates body/query params with Zod.
3. Service resolves the current session from the database-backed session validity check.
4. Permission service checks role + permission + university scope.
5. Rate limiter enforces per-user/IP budgets through the cache abstraction.
6. Repository executes tenant-scoped queries.
7. Response is normalized; errors are logged and mapped to stable codes.

## Multi-tenancy

`University.id` is the tenant root. Student-private data is scoped through `StudentEnrollment`
and explicit `universityId` columns. A university administrator receives a session whose
`managedUniversityIds` are calculated from `UserRole.universityId` on the server. Requests for
another university fail with `403` unless the user holds a global permission such as
`academic:*` or `users:*` with `scope=GLOBAL`.

## Examination integrity

- The server creates the attempt, selects and shuffles approved questions, shuffles options,
  and records the deadline.
- Student payloads include a public question id and option ids/text only; `isCorrect` and
  explanations are removed by a dedicated projection.
- Answers are saved via an idempotent `attemptId + questionId` upsert and rejected after the
  deadline.
- Submission grading runs in a single database transaction, writes `AttemptAnswer`,
  `ExamResult`, `LearningActivity`, and an `AttemptEvent`, and is guarded by a unique result per
  attempt.
- Browser timers provide UX only; the server deadline is authoritative.

## Entitlements

Plan limits live in `PlanFeature` rows and are read through
`subscriptions/services/entitlement-service.ts`. Services ask
`assertEntitlement(userId, featureKey)` before performing work. Active subscription status is
derived from `startsAt`, `endsAt` and `status`, not from cached browser state.

## Provider abstractions

- Storage: `StorageProvider.upload/getSignedUrl/delete`; local test provider by default,
  Cloudflare R2 implementation selected by env.
- Payments: `PaymentProvider.initialize/verify`; Chapa implementation requires both
  `PAYMENTS_ENABLED=true` and server-side credentials. Verification always calls the provider
  server-side, compares the stored reference/amount/currency, and applies payment plus
  subscription changes transactionally.
- AI: `AIProvider.complete`; optional. `AI_ENABLED=false` by default. AI calls use the
  subscription entitlement quota and persist owner-scoped conversations; responses are labeled
  as AI-generated and non-official.

## Testing strategy

- Unit: domain rules, permissions, entitlements, grading, validation, providers.
- Integration: repositories and services against a disposable PostgreSQL database.
- API: Route Handlers via `appRouter.request()` / Playwright request context.
- Component: React Testing Library for forms and interactive UI.
- E2E: Playwright for registration → practice → exam → result and admin workflows.

## Deployment

Vercel runs the Next.js app. PostgreSQL is provided by a managed provider; Redis by a managed
compatible service. Migrations run as a separate release step. Webhooks are registered with
provider URLs configured in environment variables. See `DEPLOYMENT.md`.
