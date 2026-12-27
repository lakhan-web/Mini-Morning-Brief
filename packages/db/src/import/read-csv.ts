import { readFile } from 'node:fs/promises';
import { parse } from 'csv-parse/sync';
import type { RawRow } from './types';
import { REQUIRED_COLUMNS } from './validate-row';

interface ParsedRecord {
  record: Record<string, string>;
  info: { lines: number };
}

export function parseCsv(content: string): RawRow[] {
  const parsed: ParsedRecord[] = parse(content, {
    columns: (header: string[]) => header.map((h) => h.trim().toLowerCase()),
    skip_empty_lines: true,
    trim: true,
    bom: true,
    info: true, // gives the real source line, so logs point at the right line even with blank lines
    relax_column_count: true, // short/long rows are reported by validation instead of aborting the file
  });

  if (parsed.length > 0) {
    const missing = REQUIRED_COLUMNS.filter((c) => !(c in parsed[0].record));
    if (missing.length) throw new Error(`CSV is missing required column(s): ${missing.join(', ')}`);
  }
  return parsed.map(({ record, info }) => ({ line: info.lines, values: record }));
}

export async function readCsvFile(filePath: string): Promise<RawRow[]> {
  return parseCsv(await readFile(filePath, 'utf8'));
}
