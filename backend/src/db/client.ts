import { sql } from 'drizzle-orm'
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

export class StudyRlsError extends Error {}

export async function requireStudyRls(database: Database) {
  const { rows } = await database.execute<{ enforced: boolean | null }>(sql`
    select pg_has_role(current_user, to_regrole('notiva_study'), 'USAGE')
      and row_security_active(to_regclass('public.notes'))
      and row_security_active(to_regclass('public.quizzes'))
      and row_security_active(to_regclass('public.questions'))
      and row_security_active(to_regclass('public.attempts'))
      and row_security_active(to_regclass('public.ai_usage')) as enforced
  `)
  if (rows[0]?.enforced !== true) {
    throw new StudyRlsError('Apply the study migrations and set DATABASE_URL to a restricted login with the notiva_study role.')
  }
}

export function withStudyUser<T>(database: Database, userId: string, run: (transaction: Transaction) => Promise<T>) {
  return database.transaction(async (transaction) => {
    await transaction.execute(sql`select set_config('app.clerk_user_id', ${userId}, true)`)
    return run(transaction)
  })
}
