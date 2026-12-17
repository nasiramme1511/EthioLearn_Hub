# Production Readiness — Milestone 9

Assessment date: 2026-12-16  
Status: **Code-side hardening complete; not approved for production launch**

## Changes delivered

- Registration verification tokens are delivered through SMTP outside local development.
  Registration fails with a safe configuration error before creating a user when SMTP is not
  configured. A rate-limited resend endpoint can recover pending registrations without disclosing
  whether an account exists; raw tokens remain limited to local development.
- Credential sign-in is rate-limited by source IP and a SHA-256 email key. Unknown accounts
  receive password-hash work, repeated failures are counted transactionally, and 10 failures
  temporarily lock the account for 15 minutes. A successful sign-in clears the counter and lock.
- Credential sign-in outcomes and completed email-verification/password resets are recorded in
  `AuditLog`; credential events retain source IP and a bounded user-agent value.
- Verification and password-reset tokens are consumed atomically only when they are unexpired,
  unconsumed, and associated with the expected user and token kind. Development tokens are not
  returned in staging or production.
- State-changing `/api/v1` requests enforce configured Origin/Fetch Metadata checks. The Chapa
  webhook is the only origin-check exception and still requires its signature and server-side
  transaction verification. Auth.js retains its own CSRF protections.
- Production rate limiting requires Redis and fails closed if Redis is missing or unavailable.
  Memory fallback is bounded and limited to development/test. Administrative writes, exam
  attempt actions, subscription cancellation, material bookmarks, and material downloads have
  explicit limits; several existing authentication, payment, AI, and exam routes retain their
  endpoint-specific limits.
- JSON request bodies are parsed as bounded streams (1 MiB maximum). Material uploads check
  authorization and department scope before parsing multipart data, reject files over 25 MiB,
  and are bounded by the Next.js 28 MiB request cap.
- Production storage requires complete private R2 configuration; there is no silent local-disk
  fallback. R2 requests have a 30-second timeout.
- Production HTML receives a per-request nonce CSP, `object-src 'none'`, HSTS, and restrictive
  frame policies. Auth pages render dynamically so their scripts receive the nonce. Inline CSS
  attributes remain allowed for the existing progress indicator; inline scripts are not allowed.
  Same-origin framing is retained only for inline material previews.
- Added `GET /api/v1/health`, a read-only GitHub Actions workflow, and five Playwright Chromium
  smoke tests. CI is configured for a disposable PostgreSQL service, read-only repository
  permissions, and no deployment/payment steps.
- The previous Turbopack filesystem tracing warning was removed by marking the local-storage
  path resolution as intentionally runtime-only. Existing Prisma indexes were reviewed; no
  schema/index changes were justified without production query-plan evidence.

## Validation performed

| Check | Result |
| --- | --- |
| Authentication registration fix — `npm run validate` | PASS: TypeScript, ESLint, 27 Vitest files / 115 passed / 5 skipped, production build. ESLint reported one pre-existing warning in `.kilo-signin-test.mjs`. |
| Local PostgreSQL registration → verification → Auth.js session → dashboard | PASS: completed through the browser; unique disposable account and test audit rows removed. Existing account count and sample-student state were rechecked. |
| `npx prisma validate` | PASS |
| `npm run db:migrate:deploy` | PASS against a newly created disposable PostgreSQL 17 container; all 8 repository migrations applied |
| `npm run db:seed` | PASS against that disposable database; 53 original practice questions and 15 sample exams seeded |
| `npm run validate` | PASS with the disposable database configured: typecheck, lint, 27 Vitest files and 106 tests, production build |
| `npm run test:e2e` | PASS after the final audit-log changes: 5 Chromium tests covering mobile-width layout, pricing/payment notice, authentication redirect, nonce CSP, and database health |

The temporary database container was stopped and removed. No production database was accessed,
no production migration was run, no real payments or AI calls were made, and nothing was
deployed or pushed. The GitHub Actions workflow itself has not yet been run on GitHub.

Non-blocking test output included the existing Vitest jsdom worker performance advisory and a
`pg` warning about concurrent `client.query()` calls in live-database test teardown. The
production build completed without warnings.

## Remaining production risks and prerequisites

1. **Production infrastructure is unverified.** Configure and verify `APP_ENV=production`,
   `AUTH_SECRET`, `AUTH_URL`, `AUTH_TRUST_HOST`, `NEXT_PUBLIC_APP_URL`, Redis, private R2 access,
   SMTP delivery, TLS, and the trusted ingress. SMTP code is implemented and unit-tested, but
   live delivery was not exercised because no SMTP host is configured locally. The application
   cannot establish that the real deployment environment has these controls correctly configured.
2. **Redis integration has not been exercised against a real Redis service in this task.**
   Production throttling deliberately returns an error rather than proceeding without Redis.
   Validate Redis connectivity, persistence/eviction policy, failover, and monitoring before
   launch. Rate-limit IP keys rely on the trusted ingress overwriting or correctly appending
   forwarding headers; verify that client-supplied forwarding headers cannot spoof the key.
3. **Backups and incident monitoring remain operator work.** This repository does not provision
   production backups/PITR, verify restore procedures, or integrate an external error-monitoring,
   alerting, or log-retention service. Rate-limit rejections, OAuth sign-in/sign-out, and all
   authorization-denial paths are not uniformly recorded in `AuditLog`. Administrative audit
   records also do not currently include source IP/user-agent fields. Complete and test those
   controls before launch.
4. **No production migration review or release was performed.** Review migration plans against
   the target database, take a verified backup, and obtain explicit approval before applying
   migrations.
5. **Upload memory pressure needs production sizing.** Multipart uploads are capped, but the
   route still buffers a PDF of up to 25 MiB before storage. Assess concurrent-upload memory
   limits; consider streaming or a short-lived direct-to-private-storage upload flow if load
   warrants it.
6. **Payment and AI remain disabled.** No provider credentials or real requests were used.
   Enabling either feature requires separate authorization, production credential setup, callback
   verification, quota checks, and provider-specific operational testing.
7. **Automated browser coverage is smoke-level.** It does not yet cover complete student exam,
   administrator/RBAC, content-approval, account recovery, or payment workflows. The mobile check
   covers one 390px viewport; a broader keyboard/screen-reader and WCAG audit remains outstanding.
8. **Performance is not load-certified.** Build and functional tests pass, but there are no
   production query-plan measurements, load tests, latency/error budgets, or broad device/resource
   benchmarks. Current UI code has no external image usage requiring image optimization; continue
   monitoring real database query latency and resource delivery.
9. **OpenAPI is still pending.** `docs/API.md` is manually maintained until the planned OpenAPI
   endpoint and contract validation are implemented.

Milestone 9 is therefore complete as code and preparation work, but the product is **not
production-ready until the operational prerequisites above are satisfied and verified**.
