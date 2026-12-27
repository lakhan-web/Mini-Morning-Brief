export interface PriceBar {
  date: string; // YYYY-MM-DD
  close: number;
  volume: number;
}

export interface InstrumentInfo {
  symbol: string;
  name: string;
  sector: string;
}

export type FlagLevel = 'critical' | 'caution' | 'info';

export type FlagCode = 'LARGE_MOVE' | 'NOTABLE_MOVE' | 'VOLUME_SPIKE' | 'NEW_20D_HIGH' | 'NEW_20D_LOW';

export interface Flag {
  code: FlagCode;
  level: FlagLevel;
  label: string;
}

export interface StockFacts {
  close: number;
  previousClose: number;
  dayChangePct: number;
  volume: number;
  avgVolume20: number;
  /** null when the 20-day average volume is 0 (ratio undefined). */
  volumeRatio: number | null;
  high20: number;
  low20: number;
}

interface StockBriefBase extends InstrumentInfo {
  flags: Flag[];
  highestLevel: FlagLevel | null;
  sentence: string;
}

export interface OkStockBrief extends StockBriefBase {
  status: 'ok';
  facts: StockFacts;
}

export interface InsufficientHistoryStockBrief extends StockBriefBase {
  status: 'insufficient_history';
  message: 'Not enough history';
  close: number;
  tradingDays: number;
}

export interface NoDataStockBrief extends StockBriefBase {
  status: 'no_data';
  message: string;
}

export type StockBrief = OkStockBrief | InsufficientHistoryStockBrief | NoDataStockBrief;
