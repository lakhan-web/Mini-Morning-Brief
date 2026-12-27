import path from 'node:path';
import { DEFAULT_CSV_PATH } from '../config';
import { withClient } from '../client';
import { log } from '../logger';
import { cleanRows } from './clean-rows';
import { loadPrices } from './load-prices';
import { readCsvFile } from './read-csv';

/** Usage: npm run db:import [-- path/to/file.csv] */
async function main(): Promise<void> {
  const filePath = path.resolve(process.argv[2] ?? DEFAULT_CSV_PATH);
  log.info(`Importing ${filePath}`);

  const rawRows = await readCsvFile(filePath);
  const { rows, skipped, warnings } = cleanRows(rawRows);

  for (const s of skipped) {
    log.warn(`Skipped line ${s.line} [${s.reason}]: ${s.details}`, s.raw);
  }
  warnings.forEach((w) => log.warn(w));

  if (rows.length === 0) {
    throw new Error('No valid rows to import');
  }

  const stats = await withClient((client) =>
    loadPrices(client, rows, { sourceFile: path.basename(filePath), rowsRead: rawRows.length, skipped }),
  );

  log.info('Import finished', {
    rowsRead: rawRows.length,
    validRows: rows.length,
    skipped: skipped.length,
    ...stats,
  });
}

main().catch((error: Error) => {
  log.error(`Import failed: ${error.message}`);
  process.exit(1);
});
