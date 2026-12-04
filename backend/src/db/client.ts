import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { requireVerifiedTls } from './connection-url.js'
import * as schema from './schema.js'

export function createDatabase(connectionString: string) {
  const pool = new Pool({ connectionString: requireVerifiedTls(connectionString), connectionTimeoutMillis: 8_000 })
  return { db: drizzle(pool, { schema }), close: () => pool.end() }
}

export type Database = ReturnType<typeof createDatabase>['db']
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0]
