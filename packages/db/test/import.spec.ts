import { cleanRows } from '../src/import/clean-rows';
import { parseCsv } from '../src/import/read-csv';
import { isValidIsoDate, validateRow } from '../src/import/validate-row';

const HEADER = 'date,symbol,name,sector,open,high,low,close,volume';
const good = (overrides: Record<string, string> = {}) => ({
  line: 2,
  values: {
    date: '2026-12-17', symbol: 'ALPHAENG', name: 'Alpha Engineering Ltd', sector: 'Capital Goods',
    open: '1400', high: '1420.5', low: '1395', close: '1412.71', volume: '466000',
    ...overrides,
  },
});

describe('isValidIsoDate', () => {
  it.each(['2026-12-17', '2028-02-29'])('accepts %s', (d) => expect(isValidIsoDate(d)).toBe(true));
  it.each(['2026-13-01', '2026-02-30', '2027-02-29', '17-12-2026', '2026-1-1', ''])('rejects %p', (d) =>
    expect(isValidIsoDate(d)).toBe(false),
  );
});

describe('validateRow', () => {
  it('parses a valid row into typed values', () => {
    expect(validateRow(good())).toEqual({
      ok: true,
      row: {
        line: 2, tradeDate: '2026-12-17', symbol: 'ALPHAENG', name: 'Alpha Engineering Ltd', sector: 'Capital Goods',
        open: 1400, high: 1420.5, low: 1395, close: 1412.71, volume: 466000,
      },
    });
  });

  it('normalises symbol case', () => {
    const result = validateRow(good({ symbol: 'alphaeng' }));
    expect(result.ok && result.row.symbol).toBe('ALPHAENG');
  });

  it.each([
    [{ volume: '' }, 'volume is empty'],
    [{ volume: '12.5' }, 'volume is not a valid number'],
    [{ volume: '-1' }, 'volume must not be negative'],
    [{ date: '2026-13-01' }, 'date is not a valid YYYY-MM-DD calendar date'],
    [{ close: '-5' }, 'close must be greater than 0'],
    [{ close: 'abc' }, 'close is not a valid number'],
    [{ symbol: '' }, 'symbol is empty'],
    [{ high: '1390' }, 'low (1395) is above high (1390)'],
    [{ close: '1500' }, 'close (1500) is outside the low-high range'],
  ])('rejects %p', (overrides, expected) => {
    const result = validateRow(good(overrides));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join('; ')).toContain(expected);
  });

  it('reports exactly one error per bad field', () => {
    const result = validateRow(good({ volume: '' }));
    expect(!result.ok && result.errors).toEqual(['volume is empty']);
  });
});

describe('cleanRows', () => {
  it('collapses exact duplicates and logs them', () => {
    const { rows, skipped } = cleanRows([good(), { ...good(), line: 9 }]);
    expect(rows).toHaveLength(1);
    expect(skipped).toEqual([expect.objectContaining({ line: 9, reason: 'duplicate' })]);
  });

  it('skips every row of a conflicting duplicate instead of guessing', () => {
    const { rows, skipped } = cleanRows([good(), { ...good({ close: '1410' }), line: 9 }]);
    expect(rows).toHaveLength(0);
    expect(skipped.map((s) => s.reason)).toEqual(['conflicting_duplicate', 'conflicting_duplicate']);
  });

  it('keeps the valid row when its duplicate is invalid', () => {
    const { rows, skipped } = cleanRows([good(), { ...good({ volume: '' }), line: 9 }]);
    expect(rows).toHaveLength(1);
    expect(skipped).toEqual([expect.objectContaining({ line: 9, reason: 'invalid' })]);
  });

  it('warns when a symbol has inconsistent name/sector', () => {
    const { warnings } = cleanRows([good(), { ...good({ date: '2026-12-16', sector: 'Engineering' }), line: 3 }]);
    expect(warnings[0]).toMatch(/ALPHAENG has several name\/sector values/);
  });
});

describe('parseCsv', () => {
  it('reports real source line numbers and tolerates short rows', () => {
    const csv = `${HEADER}\n2026-12-17,A,A Ltd,X,1,1,1,1,10\n\n2026-12-17,B,B Ltd,X,1,1,1,1\n`;
    const rows = parseCsv(csv);
    expect(rows.map((r) => r.line)).toEqual([2, 4]);
    expect(validateRow(rows[1]).ok).toBe(false);
  });

  it('fails fast when a required column is missing', () => {
    expect(() => parseCsv('date,symbol\n2026-12-17,A\n')).toThrow(/missing required column/);
  });
});
