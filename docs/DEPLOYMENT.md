# Deployment — EthioLearn Hub

## Local development

Prerequisites: Node.js 20.19+/22.12+/24+, npm, Docker.

```bash
npm install
cp .env.example .env.local       # fill local values only
docker compose up -d             # PostgreSQL 17 and Redis 7
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

## Vercel production

1. Create a Vercel project with the repository and Node.js 24 runtime.
2. Configure environment variables from `.env.example` in Vercel (never in source control):
   `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `REDIS_URL`, R2 credentials, payment credentials,
   AI credentials and email/SMTP settings. Configure `SMTP_HOST`, `SMTP_PORT`, `EMAIL_FROM`,
   and both `SMTP_USER` and `SMTP_PASSWORD` when the SMTP server requires authentication.
   Production account registration requires working SMTP verification delivery; the application
   rejects registration before account creation if the delivery configuration is missing.
   Set `APP_ENV=production`, `AUTH_TRUST_HOST=true`, and a reachable `REDIS_URL`; production
   rate limits fail closed without Redis. Configure all R2 values because production never falls
   back to local disk storage.
3. Use a managed PostgreSQL database; keep a read replica for analytics if needed.
4. Use a managed Redis-compatible service for rate limiting and caching.
5. Run `npm run db:migrate:deploy` as a separate release step before promoting the build.
6. Build with `npm run build`; generated Prisma client must be produced by `postinstall`.
7. Configure the Chapa webhook URL as
   `https://<domain>/api/v1/payments/chapa/webhook` and the callback URL is generated as
   `https://<domain>/api/v1/payments/chapa/callback`. Configure a dedicated webhook secret in
   Chapa and set `CHAPA_WEBHOOK_SECRET` on the server.
8. Enable Vercel Security Headers / firewall rules and enforce HTTPS.

## Environment separation

- `APP_ENV=development|test|production` gates seed passwords, test payment mode and AI mocks.
- `PAYMENTS_ENABLED=false` and `AI_ENABLED=false` are the defaults. Enabling live payments
  requires explicit operator authorization, live credentials, HTTPS callback/webhook URLs, and
  confirmation that webhook signature verification is configured. No keys belong in source
  control or browser bundles.
- Chapa test and live keys use distinct variable names; production must never fall back to test.
- AI providers default to disabled; the rest of the platform works without them. AI keys and
  provider URLs are server-only.
- Object storage buckets are private; only short-lived signed URLs are issued.
- Local development may omit SMTP and use the one-time verification link displayed at
  registration. Staging and production never expose verification tokens in API responses.

## Database backups

Configure automated daily backups with point-in-time recovery and a tested restore procedure.
Never apply migrations to production without a verified backup and explicit approval.

## Health checks and CI

- `GET /api/v1/health` checks database connectivity and returns no configuration or secret data.
- `.github/workflows/ci.yml` runs Prisma schema validation, migrations and seed against a
  disposable PostgreSQL service, then typecheck, lint, unit/live-database tests, production
  build, and Playwright Chromium smoke tests. It has read-only repository permissions and no
  deployment or payment steps.
- Production error monitoring is not integrated in this repository. Configure an operator-owned
  monitoring/logging service before launch; the health endpoint is not a substitute.

## Release readiness checklist

- Configure automated backups and point-in-time recovery, then test a restore before production
  migrations. This repository does not provision backups or run production migrations.
- Verify HTTPS, trusted ingress IP forwarding, Redis availability, private R2 access, SMTP
  delivery, log retention, and alert routing in the deployment environment.
- Review migrations against the target database and take a verified backup before applying.
  `npm run db:migrate:deploy` is a release operation and must be explicitly approved.
- Payments and AI remain disabled unless separately authorized and configured. CI uses an
  ephemeral database and does not call either provider.
