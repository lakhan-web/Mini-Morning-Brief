import { buildSentence, formatRupees } from './sentence';
import type { StockFacts } from './types';

const facts = (overrides: Partial<StockFacts> = {}): StockFacts => ({
  close: 1412.71,
  previousClose: 1368.9,
  dayChangePct: 3.2,
  volume: 2600,
  avgVolume20: 1000,
  volumeRatio: 2.6,
  high20: 1500,
  low20: 1300,
  ...overrides,
});

describe('buildSentence', () => {
  it('matches the example in the brief spec', () => {
    expect(buildSentence('ALPHAENG', facts())).toBe(
      'ALPHAENG closed at ₹1,412.71, up 3.20%, on 2.6 times its 20-day average volume.',
    );
  });

  it('describes falls with "down" and the absolute value', () => {
    expect(buildSentence('X', facts({ dayChangePct: -1.234 }))).toContain('down 1.23%');
  });

  it('describes a zero change as unchanged', () => {
    expect(buildSentence('X', facts({ dayChangePct: 0 }))).toContain(', unchanged,');
  });

  it('does not round a tiny move to "0.00%"', () => {
    expect(buildSentence('X', facts({ dayChangePct: 0.0016 }))).toContain('up less than 0.01%');
    expect(buildSentence('X', facts({ dayChangePct: -0.004 }))).toContain('down less than 0.01%');
  });

  it('mentions a new 20-day low', () => {
    expect(buildSentence('X', facts({ close: 1200 }))).toContain('below its previous 20-day low of ₹1,300.00');
  });

  it('handles a missing volume baseline', () => {
    expect(buildSentence('X', facts({ volumeRatio: null }))).toContain('with no 20-day average volume to compare against');
  });

  it('never contains advice or predictions', () => {
    const variants = [facts(), facts({ dayChangePct: -8, close: 1200 }), facts({ close: 1600, volumeRatio: 5 })];
    for (const f of variants) {
      expect(buildSentence('X', f)).not.toMatch(/\b(buy|sell|hold|target|expect|will|should|forecast|predict)\b/i);
    }
  });
});

describe('formatRupees', () => {
  it('uses Indian digit grouping', () => {
    expect(formatRupees(1234567.891)).toBe('₹12,34,567.89');
  });
});
