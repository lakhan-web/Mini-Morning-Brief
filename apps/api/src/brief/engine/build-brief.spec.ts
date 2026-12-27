import { buildStockBrief, orderBriefs } from './build-brief';
import { historyWithToday, makeBars } from './test-helpers';
import type { FlagLevel, StockBrief } from './types';

const instrument = (symbol = 'ALPHAENG') => ({ symbol, name: `${symbol} Ltd`, sector: 'Test' });

describe('buildStockBrief', () => {
  it('builds facts, flags and a sentence when there are 21+ trading days', () => {
    const bars = historyWithToday({ close: 106, volume: 2500 });
    const brief = buildStockBrief(instrument(), bars, '2026-12-17');

    expect(brief.status).toBe('ok');
    if (brief.status !== 'ok') return;
    expect(brief.facts).toMatchObject({ close: 106, previousClose: 100, dayChangePct: 6, volumeRatio: 2.5, high20: 100, low20: 100 });
    expect(brief.flags.map((f) => f.code)).toEqual(['LARGE_MOVE', 'VOLUME_SPIKE', 'NEW_20D_HIGH']);
    expect(brief.highestLevel).toBe('critical');
    expect(brief.sentence).toBe(
      'ALPHAENG closed at ₹106.00, up 6.00%, on 2.5 times its 20-day average volume, above its previous 20-day high of ₹100.00.',
    );
  });

  it('only uses the 20 bars immediately before the brief date', () => {
    // A very old high close must fall out of the window.
    const bars = makeBars(30, '2026-12-17', (i) => ({ close: i === 0 ? 999 : 100 }));
    bars[29].close = 101;
    const brief = buildStockBrief(instrument(), bars, '2026-12-17');
    expect(brief.status === 'ok' && brief.facts.high20).toBe(100);
  });

  it('accepts unsorted input and ignores bars after the brief date', () => {
    const bars = makeBars(25, '2026-12-20', (i) => ({ close: 100 + i }));
    const shuffled = [...bars].reverse();
    const brief = buildStockBrief(instrument(), shuffled, '2026-12-17');
    expect(brief.status).toBe('ok');
    if (brief.status !== 'ok') return;
    expect(brief.facts.close).toBe(121); // bar index 21 ends on 2026-12-17
    expect(brief.facts.previousClose).toBe(120);
  });

  describe('Not enough history', () => {
    it('returns "Not enough history" and no flags with 20 trading days', () => {
      const bars = makeBars(20, '2026-12-17', (i) => ({ close: i === 19 ? 150 : 100, volume: i === 19 ? 9000 : 1000 }));
      const brief = buildStockBrief(instrument('HORIZONAUTO'), bars, '2026-12-17');
      expect(brief).toMatchObject({
        status: 'insufficient_history',
        message: 'Not enough history',
        tradingDays: 20,
        close: 150,
        flags: [],
        highestLevel: null,
      });
      expect(brief.sentence).toBe('HORIZONAUTO closed at ₹150.00. Only 20 of the 21 trading days needed for the 20-day facts are available.');
    });

    it('is not triggered with exactly 21 trading days', () => {
      expect(buildStockBrief(instrument(), makeBars(21), '2026-12-17').status).toBe('ok');
    });

    it('counts only days up to the brief date', () => {
      const bars = makeBars(30, '2026-12-17');
      expect(buildStockBrief(instrument(), bars, '2026-12-07').status).toBe('insufficient_history');
    });
  });

  it('reports no data when the stock did not trade on the brief date', () => {
    const bars = makeBars(25, '2026-12-16');
    const brief = buildStockBrief(instrument(), bars, '2026-12-17');
    expect(brief).toMatchObject({ status: 'no_data', flags: [], highestLevel: null });
    expect(brief.sentence).toBe('ALPHAENG has no trading data for 2026-12-17.');
  });
});

describe('orderBriefs', () => {
  const ok = (symbol: string, level: FlagLevel | null, dayChangePct: number): StockBrief => ({
    ...instrument(symbol),
    status: 'ok',
    facts: { close: 1, previousClose: 1, dayChangePct, volume: 1, avgVolume20: 1, volumeRatio: 1, high20: 1, low20: 1 },
    flags: [],
    highestLevel: level,
    sentence: '',
  });
  const insufficient = (symbol: string): StockBrief => ({
    ...instrument(symbol),
    status: 'insufficient_history',
    message: 'Not enough history',
    close: 1,
    tradingDays: 5,
    flags: [],
    highestLevel: null,
    sentence: '',
  });

  it('orders by highest flag level: critical, caution, info, none', () => {
    const ordered = orderBriefs([ok('NONE', null, 9), ok('INFO', 'info', 9), ok('CRIT', 'critical', 1), ok('CAUT', 'caution', 9)]);
    expect(ordered.map((b) => b.symbol)).toEqual(['CRIT', 'CAUT', 'INFO', 'NONE']);
  });

  it('within a level, orders by absolute day change, largest first', () => {
    const ordered = orderBriefs([ok('A', 'caution', 2.1), ok('B', 'caution', -4.5), ok('C', 'caution', 3)]);
    expect(ordered.map((b) => b.symbol)).toEqual(['B', 'C', 'A']);
  });

  it('places stocks without facts after unflagged stocks, then by symbol', () => {
    const ordered = orderBriefs([insufficient('ZED'), ok('QUIET', null, 0), insufficient('ABC')]);
    expect(ordered.map((b) => b.symbol)).toEqual(['QUIET', 'ABC', 'ZED']);
  });

  it('does not mutate its input', () => {
    const input = [ok('B', null, 1), ok('A', 'critical', 6)];
    orderBriefs(input);
    expect(input.map((b) => b.symbol)).toEqual(['B', 'A']);
  });
});
