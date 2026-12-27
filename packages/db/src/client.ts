import { Client } from 'pg';
import { requireEnv } from './config';

export function createClient(): Client {
  return new Client({
    connectionString: requireEnv('DATABASE_URL'),
    // Supabase (and most hosted Postgres) require TLS; their chain is not
    // always in Node's default CA bundle, hence rejectUnauthorized: false.
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  });
}

export async function withClient<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = createClient();
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}
