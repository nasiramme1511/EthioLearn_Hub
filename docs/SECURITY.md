# Security — EthioLearn Hub

## Threat model priorities

1. Cross-tenant data access by university administrators.
2. Exam answer leakage and score manipulation.
3. Premium feature bypass through direct API calls.
4. Payment activation without independent verification.
5. Account takeover through weak sessions or password reset flaws.
6. Malicious file uploads and stored XSS.

## Controls

### Authentication

- Argon2id password hashing via `@node-rs/argon2`; no plaintext or reversible storage.
- Credential login is rate-limited by source IP and a one-way hash of the normalized email.
  Failed password attempts are counted transactionally and temporarily lock the account after
  repeated failures; unknown users incur password-hash work to reduce timing-based enumeration.
- Credential login successes/failures and completed email-verification/password-reset actions are
  written to `AuditLog`; credential login events include source IP and a bounded user-agent value.
- Auth.js session cookies are HttpOnly, Secure in production, SameSite=Lax.
- JWT session payload carries a version; server checks the user's `sessionInvalidatedAt` and
  `status` on every request, so suspension and logout revoke all sessions immediately.
- Email verification and password reset tokens are random, hashed at rest, short-lived, and
  consumed with a conditional transactional update so concurrent requests cannot reuse them.
- Verification links are sent through the configured SMTP transport outside local development.
  A rate-limited resend flow replaces older unconsumed verification tokens and returns a generic
  response that does not reveal whether an account exists.
- Development verification/reset tokens are returned only when `APP_ENV=development` and SMTP
  is not configured; staging and production never return them. Registration outside local
  development fails before creating the account if verification delivery is not configured.
- Optional Google OAuth is configured through Auth.js; unconfigured providers are hidden.

### Authorization

- Role and permission data are resolved from PostgreSQL, never from the browser.
- Services perform `requirePermission` and tenant scope checks before any data access.
- Global permissions are explicit; university admins are denied cross-university access by
  default. Administrative mutations append actor, entity, action, and university scope to
  `AuditLog`.
- Department-scoped user searches and status/role actions require matching department
  assignments or enrollments; university scoping is applied in addition to department scope.
- Approval reads are filtered by the reviewer permission for each entity type. Exam-result
  analytics are scoped through the examination's university and department.
- Department-scoped audit-log access and university-wide announcement broadcasts are denied
  until the underlying records/audience can be safely constrained to a department.

### Examination

- Question projections sent to students exclude `isCorrect` and explanations.
- Start, deadline, option shuffling, grading and result creation are server-side.
- Attempt ownership is checked on every answer and submission request.
- Autosave is idempotent; duplicate submissions return `409` and never create a second result.
- Late answers are rejected after the server deadline even if the client clock differs.
- Important events are appended to `AttemptEvent`.

### Business rules

- Entitlements are read from plan features plus an active subscription in the database.
- Expired subscriptions are persisted as `EXPIRED` when entitlements are read and immediately
  lose premium access. Metered usage reservations use a conditional database increment bounded by
  the plan quota; failed work releases its reservation.
- Payments are disabled unless `PAYMENTS_ENABLED=true`; Chapa credentials are server-only and
  test/live keys are selected explicitly by `CHAPA_MODE`. Checkout prices come from active
  database plans. Browser return data never grants entitlements.
- Chapa callback and webhook paths both call Chapa's server verification endpoint and compare
  `tx_ref`, integer minor-unit amount and currency with the pending database payment. Webhooks
  additionally validate `x-chapa-signature` or `chapa-signature` with the configured webhook
  secret. Payment state changes and subscription creation occur transactionally; provider event
  ids and payment references make repeated events idempotent.
- Subscription history and cancellation actions are user-scoped. New verified subscriptions
  begin after an existing finite paid term; a lifetime subscription cannot be replaced through
  checkout.
- AI is disabled unless `AI_ENABLED=true` and a server-side provider key/model are configured.
  The provider URL is server configuration, never client input. AI requests are authenticated,
  rate-limited and quota-reserved; conversation access is owner-scoped. Output is labelled as
  AI-generated and not official examination content. AI prompts are not populated with official
  question answer keys or explanation fields.

### Web and infrastructure

- Zod validation on all inputs; Prisma parameterized queries prevent SQL injection.
- React escapes output by default; uploaded files are served from private object storage.
- Production page responses use per-request nonce CSP, `object-src 'none'`,
  `frame-ancestors 'none'`, HSTS, and standard content/referrer/frame/permissions headers.
  Inline style attributes are allowed for the existing progress indicator; inline scripts are
  not allowed.
- State-changing `/api/v1` requests are checked against configured application origins and
  Fetch Metadata. Non-production environments also accept the request's own origin so local
  development works when Next.js selects a port other than the configured default. Production
  accepts only explicitly configured origins. The Chapa webhook is exempt from browser-origin
  checks only because the route requires its provider signature and independent server-side
  transaction verification.
- Production rate limiting requires Redis and fails closed if it is missing or unavailable.
  Local/test environments use bounded in-memory fixed windows. Admin writes, attempt writes,
  subscription mutations, and material bookmarks have per-user shared Redis limits at the API
  boundary.
- JSON APIs enforce a 1 MiB streamed body limit. PDF uploads validate authorization before
  parsing multipart data, reject files over 25 MiB, and are bounded by the Next.js request-body
  cap.
- Production material storage requires complete private R2 configuration; local disk storage is
  limited to development/test. R2 requests have a bounded timeout.
- Secrets come only from environment variables; `.env` is gitignored.

## Mandatory security tests

The test matrix in the brief is tracked in `tests/unit` and `tests/integration` and includes:
cross-student result isolation, university admin scope isolation, free-tier API bypass,
score manipulation, expired attempts, duplicate submissions, unapproved questions, failed
payments, duplicate webhooks and suspended sessions.

## Incident response

Administrative mutations, credential login outcomes, and completed account-token actions are
audited. Rate-limit rejections, OAuth sign-in/sign-out, and all permission-denial paths are not
uniformly recorded in `AuditLog`; production incident response also needs centralized logs and
provider dashboards. Rotate affected credentials immediately and invalidate sessions via
`sessionInvalidatedAt`.
