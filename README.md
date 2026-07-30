# Deal Draft

AI-powered proposal and contract generator for freelancers and creative
professionals. Live at [dealdraft.pro](https://dealdraft.pro).

A freelancer fills out one form describing their project (client, scope,
deliverables, timeline, price), and Deal Draft generates a client-ready
**proposal** and a matching **freelance services contract** in seconds —
both editable, shareable via a public link, and exportable as a PDF.

> This repository is a public, history-scrubbed copy of the production
> codebase for portfolio purposes. See [LICENSE](./LICENSE) — all rights
> reserved, source is for viewing only.

## Tech stack

- **Frontend/SSR:** [TanStack Start](https://tanstack.com/start) (React 19,
  file-based routing via TanStack Router, server functions for all backend
  calls)
- **Styling/UI:** Tailwind CSS v4, Radix UI primitives, `class-variance-authority`
- **Validation:** Zod
- **Auth & database:** Supabase (Postgres + Auth), row-level security on
  `profiles` and `documents`
- **AI generation:** Google Gemini (`gemini-2.0-flash` by default,
  configurable via env var)
- **Billing:** Stripe Checkout + Billing Portal, subscriptions synced via
  webhook
- **E2E testing:** Playwright
- **Hosting:** Nitro server output, deployed manually via PM2 behind nginx
  on a VPS (no CI/CD pipeline)

## Architecture / flow

```
Browser (React 19 + TanStack Router)
   │
   │  TanStack Start server functions (createServerFn)
   ▼
Server (Nitro, Node)
   ├── Gemini API — generates proposal + contract text from the intake form
   ├── Supabase (Postgres + Auth)
   │     ├── profiles   — plan, usage counters, Stripe customer/subscription ids
   │     └── documents  — generated proposal/contract content, share tokens
   └── Stripe
         ├── Checkout Session  — starts a Pro subscription ($19/mo)
         ├── Billing Portal    — self-serve plan management
         └── Webhook           — keeps `profiles.plan` in sync with subscription state
```

**Free vs. Pro:** free accounts get 3 generations per rolling 30-day window
(`FREE_GENERATION_LIMIT` in `src/lib/usage.ts`); Pro is unlimited, unlocked
through a Stripe subscription and enforced server-side on every generation
request.

**PDF export:** documents are exported to PDF using the browser's native
`window.print()` against print-specific CSS — no server-side PDF rendering
or third-party PDF library.

**Sharing:** a document can generate a random unguessable share token
(`createShareLink`), exposing a read-only public view (`/share/:token`)
without requiring the viewer to authenticate.

## Engineering note: surviving a Gemini model deprecation with zero downtime

Google deprecated the Gemini model Deal Draft ran on. Production started
throwing token-limit failures on generation requests. I diagnosed the
failure mode as a model-side deprecation (not a bug in the app), then
migrated the app to a supported Gemini model the same day — no downtime,
no failed generations left unresolved. The model is now driven entirely by
the `GEMINI_MODEL` env var (see `.env.example`) with a hardcoded fallback,
so a future model swap is a config change, not a code change.

## Local development

**Prerequisites:** Node.js, a Supabase project, a Stripe account (test
mode is fine), a Gemini API key.

```bash
git clone <this-repo-url>
cd dealdraft-pro
npm install
cp .env.example .env   # fill in your own Supabase/Stripe/Gemini values
npm run dev
```

Apply `supabase_schema.sql` to your Supabase project (SQL editor or CLI)
before running the app — it creates the `profiles` and `documents` tables,
RLS policies, and related triggers.

### Available scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `npm run test:e2e` | Run the Playwright E2E suite |
| `npm run test:e2e:ui` | Playwright UI mode |
| `npm run test:e2e:report` | Open the last Playwright HTML report |

## Testing

End-to-end coverage lives in `tests/e2e/` (Playwright) and exercises auth,
document generation, usage limits, billing/Stripe, sharing, and basic
security/SEO checks against a running instance. Tests that need Stripe or
a second test user skip themselves automatically when the corresponding
env vars aren't set (see `tests/e2e/env.ts`). Configure via the `E2E_*`
variables in `.env.example`.

## Deployment

No CI/CD pipeline — deploys are manual, by design, for a single-instance
VPS app:

```bash
git pull
npm install
npm run build
pm2 restart dealdraft
```

`deploy/nginx-dealdraft.conf.example` is the reverse-proxy config used in
front of the app (TLS termination, proxying to the PM2-managed Node
process). `deploy/vps-check.sh` is a post-deploy smoke test that verifies
required env vars are set and the server responds correctly behind nginx.
