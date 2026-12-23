import { Pool, QueryResult, QueryResultRow } from 'pg';
import { env } from './env';

const isRemote = !/localhost|127\.0\.0\.1/i.test(env.databaseUrl);

function stripSslModeParam(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.delete('sslmode');
    return parsed.toString();
  } catch {
    return rawUrl.replace(/([?&])sslmode=[^&]*&?/i, '$1').replace(/[?&]$/, '');
  }
}

export const pool = new Pool({
  connectionString: isRemote ? stripSslModeParam(env.databaseUrl) : env.databaseUrl,
  max: 5,
  idleTimeoutMillis: 15000,
  connectionTimeoutMillis: 10000,
  ssl: isRemote ? { rejectUnauthorized: false } : undefined,
});

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params);
}

export async function checkDatabaseConnection(): Promise<boolean> {
  const res = await pool.query('SELECT 1 AS ok');
  return res.rows[0]?.ok === 1;
}
