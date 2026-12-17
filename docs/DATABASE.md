# Database — EthioLearn Hub

## Engine and conventions

- PostgreSQL 17 locally (Docker Compose), managed PostgreSQL in production.
- Prisma 7.10.1 with the `prisma-client` generator and `@prisma/adapter-pg`.
- Multi-file schema: `prisma/schema.prisma` (generator/datasource) plus domain files in
  `prisma/models/`. Connection URL is configured in `prisma.config.ts`, never in the schema.
- All primary keys and foreign keys are UUIDs (`@db.Uuid`).
- All timestamps use `timestamptz(3)` and are written in UTC.
- Money uses integer minor units (`amountMinor Int`) plus an ISO currency code.
- Soft deletion uses `deletedAt`; history tables are append-only.
- Every tenant-owned table carries `universityId` where appropriate and an index on it.

## Schema domains

| File | Tables |
| --- | --- |
| `identity.prisma` | User, Profile, Role, Permission, UserRole, RolePermission, Session, Account, VerificationToken, AuditLog |
| `academic.prisma` | University, College, Department, Program, AcademicYear, Semester, Course, ProgramCourse, StudentEnrollment |
| `questions.prisma` | Topic, Question, QuestionOption, QuestionExplanation, QuestionSource, QuestionReview, QuestionVersion, Tag, QuestionTag |
| `examinations.prisma` | Exam, ExamSection, ExamQuestion, ExamAccess, ExamAttempt, AttemptAnswer, AttemptEvent, ExamResult |
| `learning.prisma` | Material, MaterialFile, Bookmark, StudyProgress, StudyPlan, StudyPlanItem |
| `business.prisma` | Plan, PlanFeature, Subscription, Payment, PaymentEvent, UsageRecord, Coupon, CouponRedemption |
| `ai-analytics.prisma` | AIConversation, AIMessage, LearningActivity, DailyProgress, LeaderboardSnapshot |
| `communication.prisma` | Notification, NotificationTemplate, SupportTicket, SupportMessage, PlatformSetting |

## Important constraints

- `User.email` is unique; `Profile.userId` is unique.
- `UserRole` is unique on `(userId, roleId, universityId)` with a PostgreSQL partial-unique
  strategy for global roles implemented via `globalScopeKey` in seed/service code.
- `QuestionOption` is unique on `(questionId, position)`; exactly one or more correct options are
  enforced in the service layer, never exposed to students.
- `ExamResult` is unique on `attemptId`, preventing duplicate grading.
- `AttemptAnswer` is unique on `(attemptId, questionId)`, enabling idempotent autosave.
- `PaymentEvent` is unique on `(provider, providerEventId)` for duplicate webhook protection.
- `Subscription` status/expiration is authoritative for entitlements.
- `Payment.planId` records the immutable plan selected at checkout; price and currency are
  snapshotted on `Payment` and are never taken from browser input.
- `UsageRecord` is unique on `(userId, featureKey, periodKey)` for daily/monthly quotas. Quota
  increments use a conditional atomic update, not a read-then-write counter.
- `AIConversation` and `AIMessage` are user-owned; repository queries include the authenticated
  `userId` when accessing a conversation.

## Migrations and seed

```bash
npm run db:generate          # regenerate Prisma client
npm run db:migrate           # prisma migrate dev
npm run db:seed              # deterministic dev seed (explicit only)
```

`prisma/seed.ts` is idempotent: every entity is upserted by a stable natural key. It creates
roles, permissions, missing default-plan features without overwriting operator-edited plan data,
one demo university and clearly
labelled **sample** academic content. It never creates real credentials in source control:
development passwords come from `SEED_DEV_PASSWORD` with a documented local default that is
refused outside development. The sample student login is `student@ethiolearn.local`; all seeded
development accounts share the configured seed password.

Migration `20261216010000_payment_plan` adds the nullable `Payment.planId` relation needed to
associate each checkout with its database-configured plan. Generate the Prisma client with
`npm run db:generate`; apply migrations only through the documented, explicitly approved
database workflow.

## Tenant-aware access rules

Repositories take an `AuthContext` containing `userId`, `roles`, `permissions` and
`universityScope`. If the scope is not global, every query must constrain `universityId` to the
allowed set. Tests specifically assert that a university administrator cannot read another
university's students, results or exams.

## Backup and retention

Examination attempts, answers, results and audit logs are retained for the institution's
academic record period and are never hard-deleted by application code. `deletedAt` is used for
content archived by administrators. Production backups are a release/configuration concern
documented in `DEPLOYMENT.md`.
