import { calculateFacts } from './calculate-facts';
import { evaluateFlags, highestLevel, levelRank, LOOKBACK_DAYS, MIN_TRADING_DAYS } from './rules';
import { buildInsufficientHistorySentence, buildNoDataSentence, buildSentence } from './sentence';
import type { InstrumentInfo, PriceBar, StockBrief } from './types';

/**
 * Builds the brief for one stock.
 * @param bars this stock's bars on or before the brief date, any order.
 *             Only the latest MIN_TRADING_DAYS are used.
 */
export function buildStockBrief(instrument: InstrumentInfo, bars: PriceBar[], briefDate: string): StockBrief {
  const history = bars
    .filter((bar) => bar.date <= briefDate)
    .sort((a, b) => a.date.localeCompare(b.date));
  const current = history[history.length - 1];

  if (!current || current.date !== briefDate) {
    return {
      ...instrument,
      status: 'no_data',
      message: 'No trading data on this date',
      flags: [],
      highestLevel: null,
      sentence: buildNoDataSentence(instrument.symbol, briefDate),
    };
  }

  if (history.length < MIN_TRADING_DAYS) {
    return {
      ...instrument,
      status: 'insufficient_history',
      message: 'Not enough history',
      close: current.close,
      tradingDays: history.length,
      flags: [],
      highestLevel: null,
      sentence: buildInsufficientHistorySentence(instrument.symbol, current.close, history.length, MIN_TRADING_DAYS),
    };
  }

  const previous = history.slice(-(LOOKBACK_DAYS + 1), -1);
  const facts = calculateFacts(current, previous);
  const flags = evaluateFlags(facts);
  return {
    ...instrument,
    status: 'ok',
    facts,
    flags,
    highestLevel: highestLevel(flags),
    sentence: buildSentence(instrument.symbol, facts),
  };
}

const absChange = (brief: StockBrief) => (brief.status === 'ok' ? Math.abs(brief.facts.dayChangePct) : -1);

/**
 * Highest flag level first (critical, caution, info, none), then the largest
 * absolute day change. Stocks without a day change sort after those with one;
 * symbol is the final tie-breaker so the order is deterministic.
 */
export function compareBriefs(a: StockBrief, b: StockBrief): number {
  return (
    levelRank(a.highestLevel) - levelRank(b.highestLevel) ||
    absChange(b) - absChange(a) ||
    a.symbol.localeCompare(b.symbol)
  );
}

export function orderBriefs(briefs: StockBrief[]): StockBrief[] {
  return [...briefs].sort(compareBriefs);
}
