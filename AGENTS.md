# AGENTS.md — Permanent project instructions

## Scope

These instructions apply to every file in `/home/nasir/ethiolearn-hub`. Read
`PROJECT_PLAN.md` and the relevant `docs/*.md` before making changes.

## Non-negotiable rules

1. This is a real product. Implement working code, not pseudocode or placeholder dashboards.
2. Never commit `.env`, credentials, API keys, payment secrets or private keys. Only
   `.env.example` with variable names is allowed.
3. Never fabricate official university examination questions, results, analytics or payment
   responses. Development seed data must be clearly labelled as sample/original content.
4. Never call real payment APIs, deploy, or push to Git without explicit user approval.
5. Never perform destructive database operations or modify production data without approval.
6. Never ignore TypeScript, lint, test or build errors. Fix them or document a precise blocker.
7. Keep business logic in `src/modules/**`; route handlers and components only orchestrate.
8. All access decisions are server-side. Never trust role, university or plan data from the
   browser. Every tenant-scoped query must include the authorized university scope.
9. Student-facing exam payloads must never contain correct answers or explanation text.
10. Money is stored as integer minor units. Timestamps are UTC. Primary keys are UUIDs.
11. Generated Prisma client output (`src/generated/prisma`) is gitignored and regenerated with
    `npm run db:generate`.
12. Do not upgrade packages blindly. Record version choices in `PROJECT_PLAN.md`.

## Development workflow

- Start each task by reading the relevant existing files.
- Prefer `edit` for targeted changes and `write` for new files.
- After each milestone run the consolidated validation suite:
  `npm run validate` (typecheck, lint, unit tests, build).
- Update `PROJECT_PLAN.md` with completed items and exact validation results.
- Add or update tests whenever behavior changes.
- Keep docs in sync with implementation.

## Architecture conventions

- Module layout: `domain/` (types and rules), `services/` (application services),
  `repositories/` (Prisma queries), `schemas/` (Zod), `index.ts` (public exports).
- API responses use `{ success: true, data, meta? }` or
  `{ success: false, error: { code, message, details? } }`.
- API versioning: `/api/v1/...`.
- Validation failures return HTTP 400/422; authorization failures 403; unauthenticated 401.
- Use the centralized entitlement service for every premium restriction.
- Use the storage, payment and AI provider abstractions; never call vendor SDKs from UI code.

## Communication

- Report changed files, executed commands and real validation results at milestone boundaries.
- State unresolved issues explicitly; never claim tests passed unless executed.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
