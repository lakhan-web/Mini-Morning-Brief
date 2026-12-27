import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

export interface Instrument {
  symbol: string;
  name: string;
  sector: string;
  firstDate: string | null;
  lastDate: string | null;
  tradingDays: number;
}

@Injectable()
export class InstrumentsService {
  constructor(private readonly db: DatabaseService) {}

  findAll(): Promise<Instrument[]> {
    return this.db.query<Instrument>(
      `select i.symbol, i.name, i.sector,
              to_char(min(p.trade_date), 'YYYY-MM-DD') as "firstDate",
              to_char(max(p.trade_date), 'YYYY-MM-DD') as "lastDate",
              count(p.trade_date)::int as "tradingDays"
         from instruments i
         left join daily_prices p on p.symbol = i.symbol
        group by i.symbol
        order by i.symbol`,
    );
  }

  async assertExists(symbol: string): Promise<void> {
    const rows = await this.db.query('select 1 from instruments where symbol = $1', [symbol]);
    if (rows.length === 0) {
      throw new NotFoundException(`Unknown symbol '${symbol}'. See GET /instruments for available symbols.`);
    }
  }
}
