import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { REPO_ROOT } from './config';
import { log } from './logger';

/**
 * Local-only Postgres for machines without Docker: real Postgres compiled to
 * WASM (PGlite), exposed on the normal wire protocol so `pg`, the importer
 * and the API connect exactly as they would to Supabase.
 * Data persists in .pglite/ (git-ignored). Not for production use.
 */
async function main(): Promise<void> {
  const port = Number(process.env.LOCAL_PG_PORT ?? 5432);
  const dataDir = path.join(REPO_ROOT, '.pglite');
  const db = await PGlite.create(dataDir);
  // Queries from all connections are serialised by PGlite; the limit just allows
  // the API, importer and a SQL client to be connected at the same time.
  const server = new PGLiteSocketServer({ db, port, host: '127.0.0.1', maxConnections: 20 });
  await server.start();
  log.info(`Local Postgres (PGlite) listening on postgres://postgres:postgres@localhost:${port}/postgres`);
  log.info(`Data directory: ${dataDir}. Press Ctrl+C to stop.`);

  const shutdown = async () => {
    await server.stop();
    await db.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error: Error) => {
  log.error(`Local Postgres failed to start: ${error.message}`);
  process.exit(1);
});
