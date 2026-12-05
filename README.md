# GnoHub

GnoHub is an AI-native knowledge media company. This repository holds the online course platform:
one codebase deployed separately for each region.

| Region | Site | Status |
| --- | --- | --- |
| `global` | gnohub.com | In development (first launch) |
| `cn` | gnohub.cn | Planned; config placeholder only |

## Concepts

Three independent settings, never derived from one another:

- **Region** (`REGION` env var): where a deployment runs and which database and providers it uses. See `src/config/regions/`.
- **Market**: what a user can buy, at which price, currency and terms. Chosen by the user.
- **Locale**: interface language only (`/en`, `/zh-CN`). Course language is a separate attribute of each course.

## Layout

```
messages/            UI copy per locale (no hardcoded text in components; enforced by ESLint)
src/app/[locale]/    Next.js routes
src/components/      Shared UI
src/config/          Region configuration
src/core/            Business logic and vendor-neutral provider interfaces
src/db/              Drizzle schema and database client
src/server/          Server-only, cached data access for pages
drizzle/             SQL migrations
scripts/             migrate and seed scripts
src/i18n/            next-intl routing and request config
src/proxy.ts         Locale negotiation (Next.js 16 proxy, formerly middleware)
e2e/                 Playwright tests
```

## Develop

```bash
cp .env.example .env.local   # set DATABASE_URL
npm install
npm run db:migrate
npm run db:seed              # sample catalog, development only
npm run dev                  # http://localhost:3000
```

Schema changes: edit `src/db/schema.ts`, then `npm run db:generate` to write a migration into `drizzle/`. Commit both.

## Deploy

Vercel runs `npm run vercel-build` (migrate, then build). Set `REGION` and `DATABASE_URL` in the project's environment variables.
The **Database** workflow (Actions tab, run manually) applies migrations to the database in the `DATABASE_URL` repository secret, and can load the sample catalog.

Before opening a pull request:

```bash
npm run lint
npm run typecheck
npm test
npm run build && npm run test:e2e
```

Secrets go in environment variables only. Never commit them.
