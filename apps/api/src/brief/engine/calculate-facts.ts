import { LOOKBACK_DAYS } from './rules';
import type { PriceBar, StockFacts } from './types';

/**
 * Removes binary floating-point noise (e.g. 4.999999999999 for an exact 5%)
 * so threshold comparisons behave like the decimal maths a human would do.
 * 8 decimal places is far below any precision the rules care about.
 */
export function stripFloatNoise(value: number): number {
  return Math.round(value * 1e8) / 1e8;
}

const average = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/**
 * @param current  the bar on the brief date
 * @param previous exactly LOOKBACK_DAYS bars before the brief date, oldest first
 */
export function calculateFacts(current: PriceBar, previous: PriceBar[]): StockFacts {
  if (previous.length !== LOOKBACK_DAYS) {
    throw new Error(`calculateFacts needs ${LOOKBACK_DAYS} previous bars, got ${previous.length}`);
  }
  const previousClose = previous[previous.length - 1].close;
  const closes = previous.map((bar) => bar.close);
  const avgVolume20 = average(previous.map((bar) => bar.volume));

  return {
    close: current.close,
    previousClose,
    dayChangePct: stripFloatNoise(((current.close - previousClose) / previousClose) * 100),
    volume: current.volume,
    avgVolume20: stripFloatNoise(avgVolume20),
    volumeRatio: avgVolume20 > 0 ? stripFloatNoise(current.volume / avgVolume20) : null,
    high20: Math.max(...closes),
    low20: Math.min(...closes),
  };
}
