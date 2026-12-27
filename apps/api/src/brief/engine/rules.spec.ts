import { calculateFacts } from './calculate-facts';
import { evaluateFlags, highestLevel } from './rules';
import type { FlagCode, StockFacts } from './types';

const baseFacts: StockFacts = {
  close: 100,
  previousClose: 100,
  dayChangePct: 0,
  volume: 1000,
  avgVolume20: 1000,
  volumeRatio: 1,
  high20: 110,
  low20: 90,
};

const codes = (overrides: Partial<StockFacts>): FlagCode[] =>
  evaluateFlags({ ...baseFacts, ...overrides }).map((f) => f.code);

describe('flag rules', () => {
  it('raises no flags on a quiet day', () => {
    expect(codes({})).toEqual([]);
  });

  describe('Large move (critical): |day change| >= 5%', () => {
    it.each([5, -5, 7.3, -12])('flags %p%%', (dayChangePct) => {
      expect(codes({ dayChangePct })).toEqual(['LARGE_MOVE']);
    });
    it('is critical', () => {
      expect(evaluateFlags({ ...baseFacts, dayChangePct: 5 })[0].level).toBe('critical');
    });
  });

  describe('Notable move (caution): 2% <= |day change| < 5%', () => {
    it.each([2, -2, 3.2, 4.99, -4.99999])('flags %p%%', (dayChangePct) => {
      expect(codes({ dayChangePct })).toEqual(['NOTABLE_MOVE']);
    });
    it.each([1.99, -1.999, 0])('does not flag %p%%', (dayChangePct) => {
      expect(codes({ dayChangePct })).toEqual([]);
    });
    it('is caution', () => {
      expect(evaluateFlags({ ...baseFacts, dayChangePct: 2 })[0].level).toBe('caution');
    });
  });

  describe('Volume spike (caution): volume ratio >= 2.0', () => {
    it.each([2, 2.01, 6])('flags ratio %p', (volumeRatio) => {
      expect(codes({ volumeRatio })).toEqual(['VOLUME_SPIKE']);
    });
    it.each([1.99, null])('does not flag ratio %p', (volumeRatio) => {
      expect(codes({ volumeRatio })).toEqual([]);
    });
  });

  describe('New 20-day high / low (info): strictly beyond the previous 20 closes', () => {
    it('flags a close above the 20-day high', () => {
      expect(codes({ close: 110.01 })).toEqual(['NEW_20D_HIGH']);
    });
    it('does not flag a close equal to the 20-day high', () => {
      expect(codes({ close: 110 })).toEqual([]);
    });
    it('flags a close below the 20-day low', () => {
      expect(codes({ close: 89.99 })).toEqual(['NEW_20D_LOW']);
    });
    it('does not flag a close equal to the 20-day low', () => {
      expect(codes({ close: 90 })).toEqual([]);
    });
  });

  it('can raise several flags at once', () => {
    expect(codes({ dayChangePct: 6, volumeRatio: 3, close: 120 })).toEqual(['LARGE_MOVE', 'VOLUME_SPIKE', 'NEW_20D_HIGH']);
  });

  it('treats an exact 5% computed from prices as a large move despite float error', () => {
    const previous = Array.from({ length: 20 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, close: 1, volume: 1 }));
    const facts = calculateFacts({ date: '2026-12-01', close: 1.05, volume: 1 }, previous);
    expect(evaluateFlags(facts).map((f) => f.code)).toContain('LARGE_MOVE');
  });
});

describe('highestLevel', () => {
  it('returns null when there are no flags', () => {
    expect(highestLevel([])).toBeNull();
  });
  it('picks the most severe level', () => {
    const flags = evaluateFlags({ ...baseFacts, dayChangePct: 2.5, close: 120 });
    expect(highestLevel(flags)).toBe('caution');
  });
});
