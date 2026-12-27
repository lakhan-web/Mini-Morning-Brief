import { Injectable, NotFoundException } from '@nestjs/common';
import { BriefRepository } from './brief.repository';
import { buildStockBrief, orderBriefs, StockBrief } from './engine';

export interface BriefResponse {
  date: string;
  dataRange: { earliest: string; latest: string };
  generatedAt: string;
  items: StockBrief[];
}

@Injectable()
export class BriefService {
  constructor(private readonly repo: BriefRepository) {}

  async getBrief(requestedDate?: string): Promise<BriefResponse> {
    const { earliest, latest } = await this.repo.getDataRange();
    if (!earliest || !latest) {
      throw new NotFoundException('No market data has been imported yet. Run the import job first.');
    }
    const range = { earliest, latest };

    const date = requestedDate ?? range.latest;
    if (requestedDate) await this.assertDateHasData(requestedDate, range);

    const histories = await this.repo.findWatchedHistory(date);
    const items = orderBriefs(histories.map(({ instrument, bars }) => buildStockBrief(instrument, bars, date)));

    return {
      date,
      dataRange: range,
      generatedAt: new Date().toISOString(),
      items,
    };
  }

  listTradingDates(): Promise<string[]> {
    return this.repo.listTradingDates();
  }

  private async assertDateHasData(date: string, range: { earliest: string; latest: string }): Promise<void> {
    if (date < range.earliest || date > range.latest) {
      throw new NotFoundException(`No data for ${date}. Data is available from ${range.earliest} to ${range.latest}.`);
    }
    if (!(await this.repo.hasDataOn(date))) {
      const previous = await this.repo.findPreviousTradingDate(date);
      const hint = previous ? ` The closest earlier trading day is ${previous}.` : '';
      throw new NotFoundException(`No data for ${date} (not a trading day).${hint}`);
    }
  }
}
