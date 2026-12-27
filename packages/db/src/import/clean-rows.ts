import type { CleanResult, PriceRow, RawRow, SkippedRow } from './types';
import { validateRow } from './validate-row';

const keyOf = (row: PriceRow) => `${row.symbol}|${row.tradeDate}`;

const sameValues = (a: PriceRow, b: PriceRow) =>
  a.open === b.open && a.high === b.high && a.low === b.low &&
  a.close === b.close && a.volume === b.volume &&
  a.name === b.name && a.sector === b.sector;

/**
 * Turns raw CSV rows into rows that are safe to load.
 *
 * Policy (also documented in the README):
 *  1. Rows failing validation are skipped and logged with every reason.
 *  2. Exact duplicates of a (symbol, date) are collapsed to one row.
 *  3. If two *valid* rows disagree for the same (symbol, date) we cannot know
 *     which is correct, so all of them are skipped rather than guessing.
 *     That stock then simply has no bar for that day.
 */
export function cleanRows(rawRows: RawRow[]): CleanResult {
  const skipped: SkippedRow[] = [];
  const warnings: string[] = [];
  const byKey = new Map<string, PriceRow[]>();

  for (const raw of rawRows) {
    const result = validateRow(raw);
    if (!result.ok) {
      skipped.push({ line: raw.line, reason: 'invalid', details: result.errors.join('; '), raw: raw.values });
      continue;
    }
    const group = byKey.get(keyOf(result.row)) ?? [];
    group.push(result.row);
    byKey.set(keyOf(result.row), group);
  }

  const rows: PriceRow[] = [];
  for (const [key, group] of byKey) {
    const [first, ...others] = group;
    if (others.every((other) => sameValues(first, other))) {
      rows.push(first);
      for (const dup of others) {
        skipped.push({ line: dup.line, reason: 'duplicate', details: `exact duplicate of line ${first.line} (${key})` });
      }
      continue;
    }
    for (const row of group) {
      skipped.push({
        line: row.line,
        reason: 'conflicting_duplicate',
        details: `${key} appears on lines ${group.map((r) => r.line).join(', ')} with different values`,
      });
    }
  }

  warnings.push(...findInstrumentConflicts(rows));
  rows.sort((a, b) => a.symbol.localeCompare(b.symbol) || a.tradeDate.localeCompare(b.tradeDate));
  skipped.sort((a, b) => a.line - b.line);
  return { rows, skipped, warnings };
}

/** A symbol should map to one name/sector; if not, the latest row wins and we warn. */
function findInstrumentConflicts(rows: PriceRow[]): string[] {
  const seen = new Map<string, Set<string>>();
  for (const row of rows) {
    const set = seen.get(row.symbol) ?? new Set<string>();
    set.add(`${row.name} / ${row.sector}`);
    seen.set(row.symbol, set);
  }
  return [...seen]
    .filter(([, variants]) => variants.size > 1)
    .map(([symbol, variants]) => `${symbol} has several name/sector values: ${[...variants].join(' | ')}; using the latest`);
}
