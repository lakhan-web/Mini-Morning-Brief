// Mirrors the API contract (apps/api/src/brief/engine/types.ts and services).
export type FlagLevel = 'critical' | 'caution' | 'info';

export interface Flag {
  code: string;
  level: FlagLevel;
  label: string;
}

export interface StockFacts {
  close: number;
  previousClose: number;
  dayChangePct: number;
  volume: number;
  avgVolume20: number;
  volumeRatio: number | null;
  high20: number;
  low20: number;
}

interface StockBriefBase {
  symbol: string;
  name: string;
  sector: string;
  flags: Flag[];
  highestLevel: FlagLevel | null;
  sentence: string;
}

export type StockBrief =
  | (StockBriefBase & { status: 'ok'; facts: StockFacts })
  | (StockBriefBase & { status: 'insufficient_history'; message: string; close: number; tradingDays: number })
  | (StockBriefBase & { status: 'no_data'; message: string });

export interface BriefResponse {
  date: string;
  dataRange: { earliest: string; latest: string };
  generatedAt: string;
  items: StockBrief[];
}

export interface Instrument {
  symbol: string;
  name: string;
  sector: string;
  firstDate: string | null;
  lastDate: string | null;
  tradingDays: number;
}

export interface WatchlistItem {
  symbol: string;
  name: string;
  sector: string;
  addedAt: string;
}

export interface ApiErrorBody {
  statusCode: number;
  error: string;
  message: string;
  details?: string[];
}
