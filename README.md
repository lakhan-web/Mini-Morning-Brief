# Mini Morning Brief

A small full-stack app. You add stocks to a watchlist, and the app turns end-of-day price data
into a short, **fact-only** brief for each one: numbers, rule-based flags and one templated sentence.
It never gives advice, targets or predictions.

| Part | Tech | Location |
| --- | --- | --- |
| Data import job + migrations | Node.js + TypeScript (`pg`, `csv-parse`, `zod`) | [`packages/db`](packages/db) |
| Brief engine (pure functions) | TypeScript | [`apps/api/src/brief/engine`](apps/api/src/brief/engine) |
| Backend API | NestJS 10 + TypeScript | [`apps/api`](apps/api) |
| Web app | Next.js 16 (App Router) + React 19 + TypeScript | [`apps/web`](apps/web) |
| Database | PostgreSQL, hosted on **Supabase** | [`supabase/migrations`](supabase/migrations) |

```
.
├── apps/
│   ├── api/                 NestJS API
│   │   └── src/
│   │       ├── brief/       GET /brief, GET /brief/dates
│   │       │   └── engine/  pure rules: facts, flags, sentence, ordering (+ unit tests)
│   │       ├── watchlist/   GET/POST/DELETE /watchlist
│   │       ├── instruments/ GET /instruments
│   │       ├── health/      GET /health
│   │       ├── database/    pg Pool provider
│   │       ├── common/      error filter, validators
│   │       └── config/      env validation (zod)
│   └── web/                 Next.js app (brief page + watchlist page)
├── packages/db/             migration runner, CSV import job, local Postgres
├── supabase/migrations/     SQL migrations (Supabase CLI compatible)
├── data/sample-prices.csv   the sample data
├── docker-compose.yml       db + migrate/import + api + web
└── .github/workflows/ci.yml typecheck, test, build
```

## Quick start (local, no Docker needed)

Prerequisite: Node.js 20 or newer (tested with Node 24).

```bash
npm install
cp .env.example .env                       # local defaults work as-is
cp apps/web/.env.example apps/web/.env.local
```

Run each of these in its own terminal:

```bash
npm run db:local      # 1. local Postgres (PGlite) on :5432, data kept in .pglite/
```

```bash
npm run db:setup      # 2. apply migrations + import data/sample-prices.csv (safe to re-run)
```

```bash
npm run dev:api       # 3. API on http://localhost:4000
```

```bash
npm run dev:web       # 4. web app on http://localhost:3000
```

Open <http://localhost:3000/watchlist>, add a few stocks, then open the brief.

> `npm run db:local` runs real Postgres compiled to WASM ([PGlite](https://pglite.dev)) and serves it
> over the normal Postgres protocol. It is there so you don't need Docker for local development.
> With your own Postgres (or Supabase), skip step 1 and set `DATABASE_URL`.

### With Docker

```bash
docker compose up --build
```

This starts Postgres, runs migrations and the import once, then starts the API (:4000) and the web app (:3000).

### With Supabase

1. Create a Supabase project. Go to **Project Settings → Database → Connection string**.
2. In `.env`, set `DATABASE_URL` to the session pooler or direct URI, and set `DATABASE_SSL=true`.
3. Run `npm run db:setup`. Alternatively, `supabase db push` applies the same files in `supabase/migrations`.
4. Start the API and web app as above.

## Environment variables

| Variable | Used by | Description |
| --- | --- | --- |
| `DATABASE_URL` | db, api | Postgres connection string |
| `DATABASE_SSL` | db, api | `true` for Supabase/hosted Postgres |
| `DATABASE_POOL_MAX` | api | pg pool size (default 5) |
| `PORT` | api | API port (default 4000) |
| `CORS_ORIGIN` | api | comma-separated allowed browser origins |
| `API_URL` | web | API base URL, used server-side only |

No secrets are committed. See [`.env.example`](.env.example) and [`apps/web/.env.example`](apps/web/.env.example).

## Data import job

```bash
npm run db:import                    # imports data/sample-prices.csv
npm run db:import -- path/to/other.csv
```

- **Idempotent.** Rows are upserted on the natural key `(symbol, trade_date)`, and an update only
  happens when the values actually differ. A second run reports `inserted: 0, updated: 0, unchanged: 441`.
- **Atomic.** One transaction per run, so a failure never leaves a half-imported file.
- **Audited.** Every run is stored in `import_runs`, including each skipped row and the reason.

### How bad rows are handled

Every row is validated first (date, symbol, name, sector, prices, volume, and OHLC consistency). Then:

1. **Invalid rows are skipped and logged with every reason.** We never "repair" them, because any
   repair would be a guess, and the brief must be factual.
2. **Exact duplicates** of a `(symbol, date)` are collapsed to one row; the extra copy is logged.
3. **Conflicting duplicates** are two *valid* rows for the same `(symbol, date)` with different
   values. All of them are skipped, because we can't know which one is right. That stock then has
   no bar for that day, which the brief handles like any other missing day. (The sample file has
   no such case after validation; the rule is unit-tested.)
4. Validation runs **before** deduplication. If one copy of a duplicated day is invalid and the other
   is valid, the valid row is kept.

The four rows skipped in the sample file:

| Line | Row | Reason |
| --- | --- | --- |
| 145 | BHARATCHEM 2026-12-11 | volume is empty (a valid row for that day exists on line 176) |
| 153 | ALPHAENG 2026-11-04 | exact duplicate of line 7 |
| 322 | CORALBANK 2026-13-01 | not a real calendar date |
| 395 | EVERGREENFMCG 2026-12-04 | close is −5, and high < low (a valid row exists on line 177) |

The database repeats the key rules as `CHECK` constraints, as a last line of defence.

## Brief rules: how they're implemented

All of the rules live in [`apps/api/src/brief/engine`](apps/api/src/brief/engine). The engine is pure
functions with no I/O, so it is easy to test.

- **Previous 20 days** means the 20 trading days for *that stock* before the brief date. The repository
  fetches the latest 21 bars per watched stock in one query (a `LATERAL ... LIMIT 21`).
- **Not enough history:** fewer than 21 trading days up to and including the brief date gives the
  status `insufficient_history`, no flags, and a message plus the close.
- **No data:** the date exists in the dataset, but the stock didn't trade that day. The status is
  `no_data` and there are no flags.
- **Flags:**
  - Large move (≥ 5%) and Notable move (≥ 2% and < 5%) are mutually exclusive.
  - Volume spike is a ratio ≥ 2.0.
  - New 20-day high/low use strict `>` and `<`.
- **Floating point:** day change and volume ratio are rounded to 8 decimals before comparison, so an
  exact 5% computed from prices (which IEEE-754 gives as 5.000000000000004 or 4.99999…) behaves as
  5%. Comparisons use full precision; only the display is rounded.
- **Ordering:**
  1. Highest flag level (Critical → Caution → Info → none).
  2. Absolute day change, largest first.
  3. Stocks without facts (not enough history or no data) after that.
  4. Symbol, as the tie-breaker.
- **Sentence:** a fixed template over the computed facts. No AI is used.

  > ALPHAENG closed at ₹1,412.71, up 3.20%, on 2.6 times its 20-day average volume, above its previous 20-day high of ₹1,385.55.

  A unit test checks that sentences never contain advice words such as buy, sell, hold, target or predict.

The engine was also cross-checked against an independent SQL implementation (window functions) for
**every date in the dataset**: 61 dates and 286 stock-days, with 0 mismatches in facts, flags or ordering.

## API

| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| GET | `/instruments` | 200, stocks with date range and day count | |
| GET | `/watchlist` | 200, watched stocks | |
| POST | `/watchlist` `{ "symbol": "ALPHAENG" }` | 201, the added item | 400 malformed or extra fields · 404 unknown symbol · 409 already watched |
| DELETE | `/watchlist/:symbol` | 204 | 400 malformed · 404 not on the watchlist |
| GET | `/brief?date=YYYY-MM-DD` | 200, brief (date defaults to latest) | 400 invalid date · 404 date outside the range, or a non-trading day (suggests the closest earlier day) |
| GET | `/brief/dates` | 200, trading dates, newest first | |
| GET | `/health` | 200 | 503 database down |

Symbols are case-insensitive. Every error uses one JSON shape:

```json
{ "statusCode": 404, "error": "Not Found", "message": "Unknown symbol 'NOPE'. See GET /instruments for available symbols.", "path": "/watchlist", "timestamp": "..." }
```

## Tests

```bash
npm test
```

- **Brief engine (54 tests):** every calculation, each flag rule at and around its threshold,
  "Not enough history" (20 vs 21 days), no data on the date, window boundaries, unsorted input,
  float noise, ordering, sentence formatting, and the no-advice guard.
- **Importer (26 tests):** date and number validation, one error per bad field, duplicate and
  conflict handling, CSV line numbers, and missing columns.

## Key design decisions

- **Python replaced by Node.js/TypeScript** for the import job, which the brief allows. One language
  across the repo means shared tooling, one test runner and one CI job.
- **Supabase is used as managed Postgres**, accessed with plain SQL over `pg`. The brief query uses
  `LATERAL` and window-style logic that is clearer in SQL than through supabase-js/PostgREST.
  - **RLS is enabled with no policies**, so Supabase's auto-generated public REST API exposes nothing.
    Only our API, which connects as the table owner, can read or write.
  - **No Supabase Auth.** The assignment specifies a single user with no sign-up or login.
- **Migrations are plain SQL** in `supabase/migrations`, applied by a small runner (with checksums,
  one transaction per file). The Supabase CLI can apply the same files.
- **The engine is pure and separate from NestJS.** The rules are easy to read, test and change live.
- **The web app calls the API server-side only**, from Server Components and Server Actions. The
  browser never needs the API URL or CORS, and pages render fully on first load (good on phones).
- **The date picker only offers trading dates** (from `/brief/dates`), so users can't pick a weekend.
  The API still validates the date and returns helpful errors.

Optional extras implemented: **date picker** and **GitHub Actions CI**.

## What I'd improve with more time

- API e2e tests (supertest against a throwaway Postgres or PGlite).
- Share the API response types with the web app through a workspace package, instead of mirroring them.
- Cache the brief per `(date, watchlist version)` and invalidate it on watchlist changes.
- Structured JSON logging with request IDs.
- Sector summary at the top of the brief.

## Time spent

_To be filled in._
