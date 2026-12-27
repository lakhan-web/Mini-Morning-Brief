import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { InstrumentsService } from '../instruments/instruments.service';

export interface WatchlistItem {
  symbol: string;
  name: string;
  sector: string;
  addedAt: string;
}

const SELECT_ITEM = `
  select w.symbol, i.name, i.sector, w.added_at as "addedAt"
    from watchlist w join instruments i on i.symbol = w.symbol`;

@Injectable()
export class WatchlistService {
  constructor(
    private readonly db: DatabaseService,
    private readonly instruments: InstrumentsService,
  ) {}

  findAll(): Promise<WatchlistItem[]> {
    return this.db.query<WatchlistItem>(`${SELECT_ITEM} order by w.added_at, w.symbol`);
  }

  async listSymbols(): Promise<string[]> {
    const rows = await this.db.query<{ symbol: string }>('select symbol from watchlist');
    return rows.map((r) => r.symbol);
  }

  async add(symbol: string): Promise<WatchlistItem> {
    await this.instruments.assertExists(symbol);
    const inserted = await this.db.query<{ symbol: string }>(
      'insert into watchlist (symbol) values ($1) on conflict (symbol) do nothing returning symbol',
      [symbol],
    );
    if (inserted.length === 0) {
      throw new ConflictException(`${symbol} is already on the watchlist`);
    }
    const [item] = await this.db.query<WatchlistItem>(`${SELECT_ITEM} where w.symbol = $1`, [symbol]);
    return item;
  }

  async remove(symbol: string): Promise<void> {
    const deleted = await this.db.query('delete from watchlist where symbol = $1 returning symbol', [symbol]);
    if (deleted.length === 0) {
      throw new NotFoundException(`${symbol} is not on the watchlist`);
    }
  }
}
