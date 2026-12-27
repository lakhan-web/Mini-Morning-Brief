# PROJECT_PROGRESS — Mini Morning Brief

_Last updated: 2026-12-23 (end of day 1)_

## 1. Project overview

This is the "Founding Engineer" pre-screening assignment (PDF: `Pree Screening Assignment Founding Engineer.pdf`).

**Mini Morning Brief** lets a single user keep a watchlist of stocks. The app reads end-of-day price
data and calculates facts and rule-based flags for each watched stock, then shows one card per
stock with a templated, fact-only sentence. It must never give advice, targets or predictions.

The expected effort is 4–8 hours. The deadline is 5 days from receiving the assignment.

## 2. Requirements extracted from the PDF

Status legend: ✅ done and verified · 🟡 done, not verified · ⬜ pending

### 2.1 Data import job

| Requirement | Status | Notes |
| --- | --- | --- |
| Script loads the sample CSV into PostgreSQL | ✅ | `npm run db:import`. Node/TS (PDF allows Node; user excluded Python) |
| Running it twice creates no duplicates | ✅ | Upsert on `(symbol, trade_date)`; 2nd run → 0 inserted, 0 updated, 441 unchanged |
| Handle the bad rows, log what was skipped, explain in the README | ✅ | 4 rows skipped with reasons; also stored in `import_runs` |

### 2.2 Brief engine

| Requirement | Status | Notes |
| --- | --- | --- |
| Date parameter, defaulting to the latest date in the data | ✅ | |
| Close, day change %, volume ratio, 20-day high/low | ✅ | `apps/api/src/brief/engine/calculate-facts.ts` |
| Flags: Large (critical ≥5%), Notable (caution 2–<5%), Volume spike (caution ≥2.0), New 20d high/low (info, strict) | ✅ | `rules.ts` |
| Fewer than 21 trading days → "Not enough history", no flags | ✅ | HORIZONAUTO (15 days) demonstrates it |
| Order by highest flag level, then absolute day change | ✅ | `build-brief.ts → compareBriefs` |
| Sentence built from a code template, no AI | ✅ | `sentence.ts`; reproduces the PDF example exactly |
| No hardcoded results | ✅ | Cross-checked against independent SQL: 61 dates, 286 stock-days, 0 mismatches |

### 2.3 Backend API (NestJS + TypeScript)

| Requirement | Status |
| --- | --- |
| `GET /instruments` | ✅ |
| `GET /watchlist`, `POST /watchlist`, `DELETE /watchlist/:symbol` | ✅ |
| `GET /brief?date=YYYY-MM-DD` | ✅ |
| Input validation with clear errors (unknown symbol, date with no data, …) | ✅ (manually verified with curl) |
| Extras: `GET /brief/dates` (for the date picker), `GET /health` | ✅ |

### 2.4 Web app (Next.js + TypeScript)

| Requirement | Status | Notes |
| --- | --- | --- |
| Page to add and remove watchlist stocks | ✅ | `/watchlist`; add and remove both tested in the browser |
| Brief page: one card per stock, facts, flags coloured by level, one sentence | ✅ | `/` |
| "Data as of 17 Dec 2026" | ✅ | |
| Works on a phone screen | ✅ | Checked at 375×812 |
| Date picker (optional extra) | ✅ | Uses `?date=` URL; navigation verified by invoking the handler. **Re-check with a real click** |

### 2.5 Technical requirements

| Requirement | Status | Notes |
| --- | --- | --- |
| TypeScript for API and web; PostgreSQL for storage | ✅ | |
| One command starts everything (`docker compose up`) | 🟡 | `docker-compose.yml` and `Dockerfile` are written, **but Docker isn't installed on this machine, so they're untested**. Exact non-Docker steps are in the README |
| Hosted on Vercel (web) with live link; API + DB on a free service; data loaded | ⬜ | **Main pending item.** Needs the user's Supabase and Vercel (and Render, or API on Vercel) accounts |
| Schema through migrations | ✅ | `supabase/migrations/*.sql` + runner `packages/db/src/migrate.ts` |
| Unit tests: calculations, each flag rule, Not enough history, ordering | ✅ | 54 engine tests + 26 importer tests |
| No secrets in the repo; `.env.example` | ✅ | `.env` and `.env.local` are git-ignored |
| Sensible structure, small functions, comments only where needed | ✅ | |
| GitHub Actions CI (optional extra) | 🟡 | `.github/workflows/ci.yml`; runs once the repo is pushed |

### 2.6 Submission (user's responsibility)

- ⬜ CV.
- ⬜ Private GitHub repo link.
- ⬜ Vercel live link.
- 🟡 README: written; the "time spent" section is still to be filled in.
- ⬜ Optional screen recording (≤ 5 min).
- ⬜ CTC and notice period.
- Email to the address given in the PDF, with the subject "Founding Engineer – [Your name]".

## 3. Technology stack

- **Runtime:** Node.js ≥ 20 (developed on Node 24.19, npm 11), npm workspaces monorepo.
- **Database:** PostgreSQL on **Supabase** (managed).
  - Locally: PGlite (Postgres compiled to WASM) behind `pglite-socket`, or the Docker `postgres:16`.
- **Import and migrations:** TypeScript run with `tsx`, plus `pg`, `csv-parse` and `zod`.
- **API:** NestJS 10, `pg` Pool, `class-validator`, zod for env validation, Jest + ts-jest.
- **Web:** Next.js 16 (App Router, Server Components, Server Actions), React 19, plain CSS (mobile-first, dark-mode aware).
- **Python:** not used anywhere (user requirement).

## 4. Architecture

```
Browser ──> Next.js (apps/web) ──server-side fetch──> NestJS API (apps/api) ──pg──> Postgres (Supabase)
                                                                                    ^
                     packages/db: migrate.ts + import/cli.ts ───────────────────────┘
```

- **`packages/db`**
  - `src/migrate.ts`: forward-only SQL migration runner. It uses a `schema_migrations` table and
    checksums, and refuses to run if an applied file was edited.
  - `src/import/`, as a pipeline:
    - `read-csv.ts`: parse, keeping real line numbers.
    - `validate-row.ts`: zod, one error per field.
    - `clean-rows.ts`: deduplication and conflict policy (pure).
    - `load-prices.ts`: transactional upsert plus the `import_runs` audit.
    - `cli.ts`: entry point.
  - `src/local-server.ts`: local Postgres via PGlite on :5432, data in `.pglite/`.
- **`supabase/migrations`**
  - `…0001_create_market_tables.sql`: `instruments`, `daily_prices` (PK `(symbol, trade_date)`,
    CHECK constraints, indexes), `watchlist`, `import_runs`.
  - `…0002_lock_down_public_api.sql`: RLS enabled with no policies, so Supabase's PostgREST exposes nothing.
- **`apps/api`** (NestJS)
  - `brief/engine/`: **pure** brief rules and their tests. The heart of the assignment.
  - `brief/brief.repository.ts`: one SQL query (`LATERAL … LIMIT 21`) per brief.
  - `brief/brief.service.ts`: chooses the date, validates it, then builds and orders the briefs.
  - `watchlist/`, `instruments/`, `health/`: simple modules with SQL in the services.
  - `common/filters/all-exceptions.filter.ts`: a single error JSON shape, logging 4xx/5xx.
  - `app.factory.ts`: shared app setup (CORS, ValidationPipe, filter), reusable for a serverless entry point.
- **`apps/web`** (Next.js)
  - `src/lib/api.ts`: server-only API client with an `ApiError` class.
  - `src/app/page.tsx`: brief page (Server Component).
  - `src/components/DatePicker.tsx`: client component.
  - `src/app/watchlist/`: page, Server Actions (`actions.ts`) and the client `WatchlistManager.tsx`.

## 5. Implemented features (summary)

- An idempotent, transactional, audited CSV import with a documented bad-row policy.
- SQL migrations with a checksum-verifying runner; Supabase-CLI compatible.
- The full brief engine: facts, five flag rules, insufficient-history and no-data states,
  ordering, and the sentence template.
- Full REST API with validation and consistent error responses.
- Responsive web app: brief cards coloured by flag level, legend, "Data as of …", date picker,
  watchlist management with feedback, and empty and error states.
- 80 unit tests, all passing. `npm run typecheck` and `npm run build` pass.
- `Dockerfile` and `docker-compose.yml` (untested), and GitHub Actions CI.

## 6. Completed setup and configuration

- `git init` done. **No commits yet.**
- `npm install` done; `package-lock.json` generated.
- Root `.env` was filled with **local** defaults (it was empty). `apps/web/.env.local` was created from the example.
- The local DB (`.pglite/`) has migrations applied, the sample data imported, and all 8 stocks on the watchlist.
- `.claude/launch.json` was added, so the Claude desktop preview can start the web dev server.

## 7. Environment variables (no secrets)

| Variable | Where | Example / notes |
| --- | --- | --- |
| `DATABASE_URL` | root `.env` | `postgres://postgres:postgres@localhost:5432/postgres` locally; the Supabase connection string in hosted environments |
| `DATABASE_SSL` | root `.env` | `false` locally, `true` for Supabase |
| `DATABASE_POOL_MAX` | root `.env` | `1` with local PGlite, `5` otherwise |
| `PORT` | root `.env` | `4000` |
| `CORS_ORIGIN` | root `.env` | `http://localhost:3000` (comma-separated list) |
| `API_URL` | `apps/web/.env.local` | `http://localhost:4000`; the API's public URL in production |

## 8. Known issues and limitations

1. **Docker setup is untested.** Docker isn't installed on the dev machine. Verify with `docker compose up --build`.
2. **No deployment yet.** Vercel, Supabase and the API host still need to be set up (see the next steps).
3. **Date picker:** the handler is verified, but a real browser click wasn't exercised by the
   automated check. Click through it manually.
4. **The local PGlite server is for development only.** It serialises queries; keep `DATABASE_POOL_MAX=1`.
5. **Supabase TLS:** the DB client uses `rejectUnauthorized: false` when `DATABASE_SSL=true`.
   A hardening option is to pin Supabase's CA certificate.
6. **Duplicated types:** the web app's types mirror the API's by hand. There is no shared package yet.
7. **Vulnerabilities:** `npm install` reports 23 advisories, mostly transitive through NestJS 10 and
   its CLI. Consider upgrading to NestJS 11 and running `npm audit`.
8. **Generated file:** `next build` added `.next/dev/types/**/*.ts` to `apps/web/tsconfig.json` (harmless).

## 9. Exact commands to run the project

From the repo root (`/Users/apple/mayur/test-task`).

First-time setup:

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
cp apps/web/.env.example apps/web/.env.local
```

Each day, run each of these in its own terminal:

```bash
npm run db:local
```

```bash
npm run db:setup
```

```bash
npm run dev:api
```

```bash
npm run dev:web
```

Then open <http://localhost:3000>. `db:setup` is safe to re-run; the data persists in `.pglite/`.

Checks:

```bash
npm test
```

```bash
npm run typecheck
```

```bash
npm run build
```

Production-style API (after `npm run build`):

```bash
npm run start --workspace @mmb/api
```

## 10. Next steps for tomorrow (in order)

1. **Commit** the current state: `git add -A && git commit`. Create a **private** GitHub repo and push.
   Confirm that CI passes.
2. **Supabase:**
   1. Create the project.
   2. Put the session pooler URL in `.env`, set `DATABASE_SSL=true`, and run `npm run db:setup` against it.
   3. Verify that the import's second run is a no-op on Supabase.
3. **Deploy the API.** Choose one:
   - (a) **Render** free web service. Build: `npm ci && npm run build --workspace @mmb/api`.
     Start: `npm run start --workspace @mmb/api`. Set the env vars.
   - (b) **Vercel serverless.** Add an `api/index.ts` handler that uses `createApp()` from
     `apps/api/src/app.factory.ts` (with a cached Express instance) and set `DATABASE_POOL_MAX=1`.
4. **Deploy the web app on Vercel.** Root directory `apps/web`, env `API_URL=<api url>`. Set the
   API's `CORS_ORIGIN` to the Vercel URL (only needed for direct browser calls).
5. Smoke-test the live app on desktop and phone. Click through the date picker manually.
6. If Docker is available, verify `docker compose up --build`.
7. Nice to have, if time allows:
   - API e2e tests (supertest + PGlite).
   - Shared types package.
   - Upgrade to NestJS 11 / run `npm audit`.
8. Fill in the README's **Time spent** and add the live URL to the README. Record the optional demo video.
9. Prepare for the interview: be ready to walk through `engine/`, `import/`, the repository SQL and the trade-offs.
