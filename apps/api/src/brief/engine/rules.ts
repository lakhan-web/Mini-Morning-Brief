import type { Flag, FlagLevel, StockFacts } from './types';

/** "Previous 20 days" = the 20 trading days for that stock before the brief date. */
export const LOOKBACK_DAYS = 20;
/** Brief date + the 20 previous trading days. */
export const MIN_TRADING_DAYS = LOOKBACK_DAYS + 1;

export const LARGE_MOVE_PCT = 5;
export const NOTABLE_MOVE_PCT = 2;
export const VOLUME_SPIKE_RATIO = 2;

export const LEVEL_RANK: Record<FlagLevel, number> = { critical: 0, caution: 1, info: 2 };
const NO_FLAG_RANK = 3;

export function levelRank(level: FlagLevel | null): number {
  return level === null ? NO_FLAG_RANK : LEVEL_RANK[level];
}

export function evaluateFlags(facts: StockFacts): Flag[] {
  const flags: Flag[] = [];
  const absChange = Math.abs(facts.dayChangePct);

  if (absChange >= LARGE_MOVE_PCT) {
    flags.push({ code: 'LARGE_MOVE', level: 'critical', label: 'Large move' });
  } else if (absChange >= NOTABLE_MOVE_PCT) {
    flags.push({ code: 'NOTABLE_MOVE', level: 'caution', label: 'Notable move' });
  }
  if (facts.volumeRatio !== null && facts.volumeRatio >= VOLUME_SPIKE_RATIO) {
    flags.push({ code: 'VOLUME_SPIKE', level: 'caution', label: 'Volume spike' });
  }
  if (facts.close > facts.high20) {
    flags.push({ code: 'NEW_20D_HIGH', level: 'info', label: 'New 20-day high' });
  }
  if (facts.close < facts.low20) {
    flags.push({ code: 'NEW_20D_LOW', level: 'info', label: 'New 20-day low' });
  }
  return flags;
}

export function highestLevel(flags: Flag[]): FlagLevel | null {
  return flags.reduce<FlagLevel | null>(
    (best, flag) => (levelRank(flag.level) < levelRank(best) ? flag.level : best),
    null,
  );
}
