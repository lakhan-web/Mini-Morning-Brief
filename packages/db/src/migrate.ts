import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Client } from 'pg';
import { MIGRATIONS_DIR } from './config';
import { withClient } from './client';
import { log } from './logger';

/**
 * Minimal forward-only migration runner over plain SQL files.
 * Files live in supabase/migrations so the Supabase CLI (`supabase db push`)
 * can apply the exact same files; this runner is for environments without it
 * (docker compose, CI, the local PGlite server).
 */

interface MigrationFile {
  version: string;
  name: string;
  sql: string;
  checksum: string;
}

async function loadMigrationFiles(): Promise<MigrationFile[]> {
  const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();
  return Promise.all(
    files.map(async (file) => {
      const sql = await readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
      const [version, ...rest] = file.replace(/\.sql$/, '').split('_');
      return {
        version,
        name: rest.join('_'),
        sql,
        checksum: createHash('sha256').update(sql).digest('hex'),
      };
    }),
  );
}

async function ensureMigrationsTable(client: Client): Promise<void> {
  await client.query(`
    create table if not exists schema_migrations (
      version     text primary key,
      name        text not null,
      checksum    text not null,
      applied_at  timestamptz not null default now()
    )`);
  await client.query('alter table schema_migrations enable row level security');
}

export async function migrate(client: Client): Promise<string[]> {
  await ensureMigrationsTable(client);
  const { rows } = await client.query<{ version: string; checksum: string }>(
    'select version, checksum from schema_migrations',
  );
  const applied = new Map(rows.map((r) => [r.version, r.checksum]));
  const newlyApplied: string[] = [];

  for (const migration of await loadMigrationFiles()) {
    const previous = applied.get(migration.version);
    if (previous) {
      if (previous !== migration.checksum) {
        throw new Error(
          `Migration ${migration.version}_${migration.name} was edited after being applied. ` +
            'Add a new migration instead of changing an applied one.',
        );
      }
      continue;
    }

    await client.query('begin');
    try {
      await client.query(migration.sql);
      await client.query(
        'insert into schema_migrations (version, name, checksum) values ($1, $2, $3)',
        [migration.version, migration.name, migration.checksum],
      );
      await client.query('commit');
      newlyApplied.push(`${migration.version}_${migration.name}`);
      log.info(`Applied migration ${migration.version}_${migration.name}`);
    } catch (error) {
      await client.query('rollback');
      throw error;
    }
  }
  return newlyApplied;
}

if (require.main === module) {
  withClient(migrate)
    .then((applied) => {
      log.info(applied.length ? `Done: ${applied.length} migration(s) applied` : 'Schema is up to date');
    })
    .catch((error: Error) => {
      log.error(`Migration failed: ${error.message}`);
      process.exit(1);
    });
}
