import type { StockFacts } from './types';

const priceFormat = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatRupees = (value: number) => `₹${priceFormat.format(value)}`;

function describeChange(dayChangePct: number): string {
  if (dayChangePct === 0) return 'unchanged';
  const direction = dayChangePct > 0 ? 'up' : 'down';
  const rounded = Math.abs(dayChangePct).toFixed(2);
  // "up 0.00%" reads as a contradiction, so tiny moves say so explicitly.
  return rounded === '0.00' ? `${direction} less than 0.01%` : `${direction} ${rounded}%`;
}

function describeVolume(volumeRatio: number | null): string {
  return volumeRatio === null
    ? 'with no 20-day average volume to compare against'
    : `on ${volumeRatio.toFixed(1)} times its 20-day average volume`;
}

function describeRange(facts: StockFacts): string {
  if (facts.close > facts.high20) return `, above its previous 20-day high of ${formatRupees(facts.high20)}`;
  if (facts.close < facts.low20) return `, below its previous 20-day low of ${formatRupees(facts.low20)}`;
  return '';
}

/**
 * Fixed template over calculated facts only. It deliberately has no wording
 * that could read as advice (buy/sell/hold, targets, forecasts).
 */
export function buildSentence(symbol: string, facts: StockFacts): string {
  return (
    `${symbol} closed at ${formatRupees(facts.close)}, ${describeChange(facts.dayChangePct)}, ` +
    `${describeVolume(facts.volumeRatio)}${describeRange(facts)}.`
  );
}

export function buildInsufficientHistorySentence(symbol: string, close: number, tradingDays: number, required: number): string {
  return `${symbol} closed at ${formatRupees(close)}. Only ${tradingDays} of the ${required} trading days needed for the 20-day facts are available.`;
}

export function buildNoDataSentence(symbol: string, date: string): string {
  return `${symbol} has no trading data for ${date}.`;
}
