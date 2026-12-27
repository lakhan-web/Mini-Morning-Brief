import type { PriceBar } from './types';

const DAY_MS = 86_400_000;

/** Consecutive daily bars ending on `endDate`, oldest first. */
export function makeBars(
  count: number,
  endDate = '2026-12-17',
  bar: (index: number) => Partial<PriceBar> = () => ({}),
): PriceBar[] {
  const end = new Date(`${endDate}T00:00:00Z`).getTime();
  return Array.from({ length: count }, (_, i) => ({
    date: new Date(end - (count - 1 - i) * DAY_MS).toISOString().slice(0, 10),
    close: 100,
    volume: 1000,
    ...bar(i),
  }));
}

/**
 * 20 flat bars (close 100, volume 1000, so 20-day high = low = 100 unless overridden)
 * followed by the brief-date bar.
 */
export function historyWithToday(today: Partial<PriceBar>, previous: (i: number) => Partial<PriceBar> = () => ({})) {
  const bars = makeBars(21, '2026-12-17', previous);
  bars[20] = { ...bars[20], ...today };
  return bars;
}
