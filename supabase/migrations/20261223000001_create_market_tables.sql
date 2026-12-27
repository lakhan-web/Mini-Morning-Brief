-- Instruments: one row per listed stock. Name/sector come from the price file.
create table if not exists instruments (
  symbol      text primary key check (symbol ~ '^[A-Z0-9&.-]{1,20}$'),
  name        text not null check (length(trim(name)) > 0),
  sector      text not null check (length(trim(sector)) > 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- End-of-day prices. (symbol, trade_date) is the natural key, which is what
-- makes the import idempotent (upsert on conflict).
create table if not exists daily_prices (
  symbol      text not null references instruments (symbol) on delete cascade,
  trade_date  date not null,
  open        numeric(14, 4) not null check (open > 0),
  high        numeric(14, 4) not null check (high > 0),
  low         numeric(14, 4) not null check (low > 0),
  close       numeric(14, 4) not null check (close > 0),
  volume      bigint not null check (volume >= 0),
  updated_at  timestamptz not null default now(),
  primary key (symbol, trade_date),
  -- Last line of defence; the importer validates the same rules first.
  constraint daily_prices_range_ck check (
    low <= high and open between low and high and close between low and high
  )
);

-- The brief asks for "latest N rows per symbol up to a date", served by this index.
create index if not exists daily_prices_symbol_date_desc_idx
  on daily_prices (symbol, trade_date desc);
create index if not exists daily_prices_trade_date_idx
  on daily_prices (trade_date);

-- Single-user watchlist (the assignment needs no auth).
create table if not exists watchlist (
  symbol    text primary key references instruments (symbol) on delete cascade,
  added_at  timestamptz not null default now()
);

-- Audit trail of import runs, including every skipped row and why.
create table if not exists import_runs (
  id             bigint generated always as identity primary key,
  source_file    text not null,
  started_at     timestamptz not null default now(),
  finished_at    timestamptz,
  rows_read      integer not null default 0,
  rows_upserted  integer not null default 0,
  rows_skipped   integer not null default 0,
  skipped        jsonb not null default '[]'::jsonb
);
