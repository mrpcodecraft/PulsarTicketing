import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureDatabaseExists, getPool } from '../config/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Runs idempotent DDL statements from schema.sql to initialize the database.
 */
export async function initializeDatabase(): Promise<void> {
  await ensureDatabaseExists();
  const localSchema = path.join(__dirname, 'schema.sql');
  const fallbackSchema = path.resolve(__dirname, '../../src/db/schema.sql');
  let sql: string;
  try {
    sql = await fs.readFile(localSchema, 'utf8');
  } catch {
    sql = await fs.readFile(fallbackSchema, 'utf8');
  }

  const statements = sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);

  const pool = getPool();
  for (const statement of statements) {
    await pool.query(statement);
  }
}

// Allow running directly via `npm run db:init`
const isDirectExecution = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectExecution) {
  initializeDatabase()
    .then(() => {
      console.log('Database schema initialized successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Database initialization failed:', err);
      process.exit(1);
    });
}
