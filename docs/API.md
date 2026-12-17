# API — EthioLearn Hub v1

Base URL: `/api/v1`

## Response format

Success:

```json
{ "success": true, "data": { }, "meta": { "page": 1, "limit": 20, "total": 42 } }
```

Failure:

```json
{ "success": false, "error": { "code": "FORBIDDEN", "message": "..." , "details": {} } }
```

## Status codes

| Code | Meaning |
| --- | --- |
| 200 | Success |
| 201 | Created |
| 204 | No content |
| 400 | Invalid request syntax |
| 401 | Authentication required |
| 403 | Permission or tenant scope denied |
| 404 | Not found (or intentionally hidden) |
| 409 | Conflict / duplicate submission |
| 413 | Request body exceeds the endpoint limit |
| 422 | Schema validation failed |
| 429 | Rate limited |
| 500 | Unexpected server error |
| 503 | Required service unavailable (for example database health or production rate limiter) |

## Conventions

- All list endpoints accept `page`, `limit`, `search`, `sort` and domain filters; validated by Zod.
- All mutations validate the request body server-side.
- Authentication uses HttpOnly, Secure (in production), `SameSite=Lax` cookies managed by Auth.js.
- Rate limits are keyed by user id when authenticated and IP otherwise.
- JSON request bodies are streamed and capped at 1 MiB; multipart PDF upload is limited to 25 MiB
  plus multipart overhead. State-changing `/api/v1` requests must use a configured application
  origin (signed provider webhooks are independently verified).
- An OpenAPI JSON endpoint is not implemented yet; this document is the current manually
  maintained API reference.

## Endpoint groups

| Resource | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/reset-request`, `/auth/reset-confirm`, `/auth/verify`, `/auth/verify/resend` |
| Users | `GET/POST /users`, `GET/PATCH/DELETE /users/:id`, roles and suspension actions |
| Academic | `/universities`, `/colleges`, `/departments`, `/programs`, `/academic-years`, `/semesters`, `/courses` |
| Questions | `/questions`, `/questions/:id`, `/questions/:id/review`, `/questions/import`, `/questions/export` |
| Exams | `/exams`, `/exams/:id`, `/exams/:id/attempts`, `/attempts/:id`, `/attempts/:id/answers`, `/attempts/:id/submit` |
| Results | `/results`, `/results/:id` |
| Learning | `/materials`, `/bookmarks`, `/study-plans`, `/progress` |
| Analytics | `/analytics/dashboard`, `/analytics/weak-topics`, `/leaderboard` |
| AI | `POST /ai/assistant` (authenticated, plan quota enforced) |
| Payments | `POST /subscriptions/checkout`, `POST /subscriptions/verify`, `POST /payments/chapa/webhook`, `GET /payments/chapa/callback` |
| Subscriptions | `GET /subscriptions/current`, `GET /subscriptions/plans`, `GET /subscriptions/billing`, `POST /subscriptions/cancel` |
| Notifications | `/notifications`, `/notifications/:id/read` |
| Admin | `/admin/overview`, `/admin/audit-logs`, `/admin/settings`, `/admin/plans` |
| Health | `GET /health` |

`POST /subscriptions/checkout` accepts only a plan id; price and currency are loaded from the
database. The browser return route never activates a subscription by itself: it asks the provider
to verify the transaction, including transaction reference, amount and currency. Chapa webhooks
must carry a valid configured signature and are independently verified against Chapa. Payment
endpoints return no checkout session when `PAYMENTS_ENABLED` is not exactly `true`.

Registration creates a pending account and sends a 24-hour email verification link through the
configured SMTP transport. `POST /auth/verify` consumes that link; `POST /auth/verify/resend`
accepts `{ "email": "..." }`, is rate-limited, and returns a generic response regardless of
whether an account needs verification. Development may return a verification token only when
`APP_ENV=development` and SMTP is not configured. Outside local development, registration
returns `503 SERVICE_UNAVAILABLE` before account creation if verification delivery is not
configured.

The AI endpoint accepts one action (`EXPLAIN`, `STEP_BY_STEP`, `RECOMMEND`, `PRACTICE`, or
`SUMMARIZE`) and a user-provided prompt/material excerpt. It requires the `ai.messagesPerDay`
entitlement, atomically reserves quota, persists the conversation and labels all responses as
AI-generated and non-official. `AI_ENABLED` must be exactly `true` and server credentials must be
configured.

Central plan administration is available through `GET /admin/plans` and
`PATCH /admin/plans/:planId`; it requires global `settings:write` permission and writes an audit
record. Metered practice and AI features require a daily or monthly quota period.

### Administration access

The `/api/v1/admin/*` handlers resolve the caller's permissions, university memberships, and
department memberships from the current database-backed session. List and report queries apply
both university and department scope server-side; caller-provided scope parameters never grant
additional access. User listing, scoped role assignment/status changes, approval queues,
announcements, platform settings, reports, and audit-log routes are implemented. Approval
responses omit entity types the caller is not authorized to review. Department-scoped users
cannot retrieve university-wide audit logs or broadcast university-wide announcements.
