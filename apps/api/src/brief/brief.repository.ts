import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { InstrumentInfo, MIN_TRADING_DAYS, PriceBar } from './engine';

export interface WatchedHistory {
  instrument: InstrumentInfo;
  bars: PriceBar[];
}

interface HistoryRow {
  symbol: string;
  name: string;
  sector: string;
  date: string | null;
  close: number | null;
  volume: number | null;
}

@Injectable()
export class BriefRepository {
  constructor(private readonly db: DatabaseService) {}

  async getDataRange(): Promise<{ earliest: string | null; latest: string | null }> {
    const [row] = await this.db.query<{ earliest: string | null; latest: string | null }>(
      `select to_char(min(trade_date), 'YYYY-MM-DD') as earliest,
              to_char(max(trade_date), 'YYYY-MM-DD') as latest
         from daily_prices`,
    );
    return row;
  }

  async hasDataOn(date: string): Promise<boolean> {
    const rows = await this.db.query('select 1 from daily_prices where trade_date = $1 limit 1', [date]);
    return rows.length > 0;
  }

  async findPreviousTradingDate(date: string): Promise<string | null> {
    const [row] = await this.db.query<{ date: string | null }>(
      `select to_char(max(trade_date), 'YYYY-MM-DD') as date from daily_prices where trade_date < $1`,
      [date],
    );
    return row?.date ?? null;
  }

  async listTradingDates(): Promise<string[]> {
    const rows = await this.db.query<{ date: string }>(
      `select distinct to_char(trade_date, 'YYYY-MM-DD') as date from daily_prices order by date desc`,
    );
    return rows.map((r) => r.date);
  }

  /**
   * For each watched stock, its latest MIN_TRADING_DAYS bars on or before the
   * date (one round trip; uses the (symbol, trade_date desc) index).
   * Dates are returned as text and numbers as float8 to avoid pg's Date/
   * timezone conversion and numeric-as-string defaults.
   */
  async findWatchedHistory(date: string): Promise<WatchedHistory[]> {
    const rows = await this.db.query<HistoryRow>(
      `select w.symbol, i.name, i.sector,
              to_char(p.trade_date, 'YYYY-MM-DD') as date,
              p.close::float8 as close,
              p.volume::float8 as volume
         from watchlist w
         join instruments i on i.symbol = w.symbol
         left join lateral (
           select trade_date, close, volume
             from daily_prices dp
            where dp.symbol = w.symbol and dp.trade_date <= $1
            order by dp.trade_date desc
            limit $2
         ) p on true
        order by w.symbol, p.trade_date`,
      [date, MIN_TRADING_DAYS],
    );
    return groupBySymbol(rows);
  }
}

function groupBySymbol(rows: HistoryRow[]): WatchedHistory[] {
  const bySymbol = new Map<string, WatchedHistory>();
  for (const row of rows) {
    const entry = bySymbol.get(row.symbol) ?? {
      instrument: { symbol: row.symbol, name: row.name, sector: row.sector },
      bars: [],
    };
    if (row.date !== null && row.close !== null && row.volume !== null) {
      entry.bars.push({ date: row.date, close: row.close, volume: row.volume });
    }
    bySymbol.set(row.symbol, entry);
  }
  return [...bySymbol.values()];
}
