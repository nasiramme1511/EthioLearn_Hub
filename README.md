# EthioLearn Hub

Educational SaaS for Ethiopian university exit-examination preparation.

See [PROJECT_PLAN.md](PROJECT_PLAN.md) for scope and milestones, [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
for system design, and [docs/DATABASE.md](docs/DATABASE.md) for the data model.

## Quick start

```bash
npm install
cp .env.example .env.local
docker compose up -d
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Validation: `npm run validate`.

Do not commit `.env*` files other than `.env.example`.
