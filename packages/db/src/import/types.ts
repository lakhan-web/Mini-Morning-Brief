export interface RawRow {
  /** 1-based line number in the source file (header is line 1). */
  line: number;
  values: Record<string, string>;
}

export interface PriceRow {
  line: number;
  tradeDate: string; // YYYY-MM-DD
  symbol: string;
  name: string;
  sector: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type SkipReason = 'invalid' | 'duplicate' | 'conflicting_duplicate';

export interface SkippedRow {
  line: number;
  reason: SkipReason;
  details: string;
  raw?: Record<string, string>;
}

export interface CleanResult {
  rows: PriceRow[];
  skipped: SkippedRow[];
  warnings: string[];
}
