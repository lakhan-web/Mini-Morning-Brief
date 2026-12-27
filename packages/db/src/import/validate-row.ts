import { z } from 'zod';
import type { PriceRow, RawRow } from './types';

export const REQUIRED_COLUMNS = [
  'date', 'symbol', 'name', 'sector', 'open', 'high', 'low', 'close', 'volume',
] as const;

/** True only for real calendar dates in strict YYYY-MM-DD form (rejects 2026-13-01, 2026-02-30). */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const text = (field: string) =>
  z.string({ required_error: `${field} is missing` }).trim().min(1, `${field} is empty`);

/**
 * Parses a numeric field, reporting exactly one problem per field.
 * Number('') is 0, so emptiness is rejected before conversion.
 */
const numeric = (field: string, pattern: RegExp, check: (n: number) => string | null) =>
  z.string({ required_error: `${field} is missing` }).trim().transform((value, ctx) => {
    const problem =
      value === '' ? `${field} is empty`
      : !pattern.test(value) ? `${field} is not a valid number ('${value}')`
      : check(Number(value));
    if (problem) {
      ctx.addIssue({ code: 'custom', message: problem });
      return z.NEVER;
    }
    return Number(value);
  });

const decimal = (field: string) =>
  numeric(field, /^-?\d+(\.\d+)?$/, (n) => (n > 0 ? null : `${field} must be greater than 0 (got ${n})`));

const volume = numeric('volume', /^-?\d+$/, (n) =>
  n < 0 ? `volume must not be negative (got ${n})` : Number.isSafeInteger(n) ? null : 'volume is too large',
);

const rowSchema = z
  .object({
    date: text('date').refine(isValidIsoDate, 'date is not a valid YYYY-MM-DD calendar date'),
    symbol: text('symbol')
      .transform((v) => v.toUpperCase())
      .refine((v) => /^[A-Z0-9&.-]{1,20}$/.test(v), 'symbol has invalid characters'),
    name: text('name'),
    sector: text('sector'),
    open: decimal('open'),
    high: decimal('high'),
    low: decimal('low'),
    close: decimal('close'),
    volume,
  })
  .superRefine((row, ctx) => {
    if (row.low > row.high) {
      ctx.addIssue({ code: 'custom', message: `low (${row.low}) is above high (${row.high})` });
      return;
    }
    for (const field of ['open', 'close'] as const) {
      if (row[field] < row.low || row[field] > row.high) {
        ctx.addIssue({ code: 'custom', message: `${field} (${row[field]}) is outside the low-high range` });
      }
    }
  });

export type RowValidation = { ok: true; row: PriceRow } | { ok: false; errors: string[] };

export function validateRow(raw: RawRow): RowValidation {
  const result = rowSchema.safeParse(raw.values);
  if (!result.success) {
    return { ok: false, errors: result.error.issues.map((issue) => issue.message) };
  }
  const { date, ...rest } = result.data;
  return { ok: true, row: { line: raw.line, tradeDate: date, ...rest } };
}
