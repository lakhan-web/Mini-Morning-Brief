-- Supabase auto-exposes the public schema over its REST API (PostgREST) to the
-- anon/authenticated roles. This app only talks to Postgres through its own
-- NestJS API, so enable RLS with no policies: PostgREST clients get nothing,
-- while the API's database role (table owner) is unaffected.
alter table instruments  enable row level security;
alter table daily_prices enable row level security;
alter table watchlist    enable row level security;
alter table import_runs  enable row level security;
