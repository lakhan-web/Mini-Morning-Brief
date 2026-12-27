import { calculateFacts, stripFloatNoise } from './calculate-facts';
import { makeBars } from './test-helpers';

describe('calculateFacts', () => {
  const previous = makeBars(20, '2026-12-16', (i) => ({ close: 100 + i, volume: 1000 + i * 100 }));
  // closes 100..119, volumes 1000..2900 (avg 1950)

  it('computes close and day change against the previous trading day', () => {
    const facts = calculateFacts({ date: '2026-12-17', close: 124.95, volume: 3900 }, previous);
    expect(facts.close).toBe(124.95);
    expect(facts.previousClose).toBe(119);
    expect(facts.dayChangePct).toBe(5);
  });

  it('computes volume ratio against the average of the previous 20 volumes', () => {
    const facts = calculateFacts({ date: '2026-12-17', close: 119, volume: 3900 }, previous);
    expect(facts.avgVolume20).toBe(1950);
    expect(facts.volumeRatio).toBe(2);
  });

  it('takes the 20-day high/low from previous closes only, not the brief date', () => {
    const facts = calculateFacts({ date: '2026-12-17', close: 500, volume: 1 }, previous);
    expect(facts.high20).toBe(119);
    expect(facts.low20).toBe(100);
  });

  it('handles negative day changes', () => {
    const facts = calculateFacts({ date: '2026-12-17', close: 113.05, volume: 1 }, previous);
    expect(facts.dayChangePct).toBe(-5);
  });

  it('returns a null volume ratio when the 20-day average volume is zero', () => {
    const zeroVolume = makeBars(20, '2026-12-16', () => ({ volume: 0 }));
    expect(calculateFacts({ date: '2026-12-17', close: 100, volume: 500 }, zeroVolume).volumeRatio).toBeNull();
  });

  it('refuses a window that is not exactly 20 bars', () => {
    expect(() => calculateFacts({ date: '2026-12-17', close: 1, volume: 1 }, previous.slice(1))).toThrow(/20 previous bars/);
  });
});

describe('stripFloatNoise', () => {
  it('removes binary floating point error so threshold checks are exact', () => {
    const raw = ((1.05 - 1) / 1) * 100; // 5.000000000000004 in IEEE-754
    expect(raw).not.toBe(5);
    expect(stripFloatNoise(raw)).toBe(5);
  });
});
