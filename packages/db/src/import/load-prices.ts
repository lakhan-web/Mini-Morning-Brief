import type { Client } from 'pg';
import type { PriceRow, SkippedRow } from './types';

export interface LoadStats {
  instrumentsUpserted: number;
  inserted: number;
  updated: number;
  unchanged: number;
}

/** Latest row per symbol decides name/sector (rows are sorted by date already). */
function instrumentsFrom(rows: PriceRow[]) {
  const map = new Map<string, { name: string; sector: string }>();
  for (const row of rows) map.set(row.symbol, { name: row.name, sector: row.sector });
  return [...map].map(([symbol, v]) => ({ symbol, ...v }));
}

async function upsertInstruments(client: Client, rows: PriceRow[]): Promise<number> {
  const instruments = instrumentsFrom(rows);
  const result = await client.query(
    `insert into instruments (symbol, name, sector)
     select * from unnest($1::text[], $2::text[], $3::text[])
     on conflict (symbol) do update
       set name = excluded.name, sector = excluded.sector, updated_at = now()
       where (instruments.name, instruments.sector) is distinct from (excluded.name, excluded.sector)`,
    [instruments.map((i) => i.symbol), instruments.map((i) => i.name), instruments.map((i) => i.sector)],
  );
  return result.rowCount ?? 0;
}

/**
 * Idempotent upsert keyed on (symbol, trade_date). Re-running the same file
 * changes nothing; a corrected file updates only rows whose values differ.
 * `xmax = 0` is true only for freshly inserted tuples, which lets one
 * statement report inserted vs updated.
 */
async function upsertPrices(client: Client, rows: PriceRow[]) {
  const col = <K extends keyof PriceRow>(key: K) => rows.map((r) => r[key]);
  const result = await client.query<{ inserted: boolean }>(
    `insert into daily_prices (symbol, trade_date, open, high, low, close, volume)
     select * from unnest($1::text[], $2::date[], $3::numeric[], $4::numeric[], $5::numeric[], $6::numeric[], $7::bigint[])
     on conflict (symbol, trade_date) do update
       set open = excluded.open, high = excluded.high, low = excluded.low,
           close = excluded.close, volume = excluded.volume, updated_at = now()
       where (daily_prices.open, daily_prices.high, daily_prices.low, daily_prices.close, daily_prices.volume)
             is distinct from (excluded.open, excluded.high, excluded.low, excluded.close, excluded.volume)
     returning (xmax = 0) as inserted`,
    [col('symbol'), col('tradeDate'), col('open'), col('high'), col('low'), col('close'), col('volume')],
  );
  const inserted = result.rows.filter((r) => r.inserted).length;
  const updated = result.rows.length - inserted;
  return { inserted, updated, unchanged: rows.length - inserted - updated };
}

export async function loadPrices(
  client: Client,
  rows: PriceRow[],
  meta: { sourceFile: string; rowsRead: number; skipped: SkippedRow[] },
): Promise<LoadStats> {
  await client.query('begin');
  try {
    const instrumentsUpserted = await upsertInstruments(client, rows);
    const priceStats = await upsertPrices(client, rows);
    await client.query(
      `insert into import_runs (source_file, finished_at, rows_read, rows_upserted, rows_skipped, skipped)
       values ($1, now(), $2, $3, $4, $5::jsonb)`,
      [
        meta.sourceFile,
        meta.rowsRead,
        priceStats.inserted + priceStats.updated,
        meta.skipped.length,
        JSON.stringify(meta.skipped),
      ],
    );
    await client.query('commit');
    return { instrumentsUpserted, ...priceStats };
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
}
