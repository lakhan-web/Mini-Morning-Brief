import path from 'node:path';
import dotenv from 'dotenv';

// All scripts share the repo-root .env so there is a single place to configure.
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const REPO_ROOT = path.resolve(__dirname, '../../..');
export const MIGRATIONS_DIR = path.join(REPO_ROOT, 'supabase', 'migrations');
export const DEFAULT_CSV_PATH = path.join(REPO_ROOT, 'data', 'sample-prices.csv');

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}. See .env.example.`);
  }
  return value;
}
