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
src/server/          Server-only code: cached data access, auth session, Server Actions
drizzle/             SQL migrations
scripts/             migrate and seed scripts
src/i18n/            next-intl routing and request config
src/proxy.ts         Locale negotiation and session renewal (Next.js 16 proxy, formerly middleware)
e2e/                 Playwright tests
compose.yaml, dev/   Local PostgreSQL, auth server, Mailpit and stripe-mock (development and CI only)
```

## Develop

```bash
docker compose up -d --wait  # PostgreSQL, auth server, Mailpit (sign-in emails: http://localhost:8025), stripe-mock
cp .env.example .env.local   # works as is with the services above
npm install
npm run db:migrate
npm run db:seed              # sample catalog, development only
npm run dev                  # http://localhost:3000
```

Schema changes: edit `src/db/schema.ts`, then `npm run db:generate` to write a migration into `drizzle/`. Commit both.

## Deploy

Vercel runs `npm run vercel-build` (migrate, then build). Set these in the project's environment variables:
`REGION`, `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`,
`STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` (the last three are server only).

Membership (one subscription unlocks every course) runs on Stripe Billing for gnohub.com:
- Webhook endpoint `https://<site>/api/webhooks/stripe` for the events `customer.subscription.created`,
  `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused` and
  `customer.subscription.resumed`; its signing secret goes in `STRIPE_WEBHOOK_SECRET`. Membership is granted
  only by that verified webhook, never by the return from checkout.
- Customer portal (Settings → Billing → Customer portal): save it once, allowing cancellation, plan
  switching and payment method updates. The account page's "manage" button opens it.
- Prices, coupons (Stripe promotion codes) and redeem codes are managed in the back office at `/admin/billing`.
  A changed price applies to new subscriptions; existing subscribers keep theirs.

Test accounts: `ALL_ACCESS_EMAILS` (optional, comma separated) lists email addresses that can watch every
course, including ones added later, without subscribing. Checked on the server at sign-in time; redeploy after changing it.

Supabase Auth settings for gnohub.com:
- Sign-in is by one-time email code. In Authentication → Email Templates, make the **Magic Link** and
  **Confirm signup** templates show the code with `{{ .Token }}`.
- Set the Site URL to the site's origin, and use a real SMTP sender before launch (the built-in one is rate limited).
- Every table has row level security on with no policies, so the public Data API cannot read them.
  The app reads the database from the server only.
The **Database** workflow (Actions tab, run manually) applies migrations to the database in the `DATABASE_URL` repository secret, and can load the sample catalog.

Before opening a pull request:

```bash
npm run lint
npm run typecheck
npm test
npm run build && npm run test:e2e
```

Secrets go in environment variables only. Never commit them.
