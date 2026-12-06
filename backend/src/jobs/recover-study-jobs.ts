import { sql } from 'drizzle-orm'
import type { Database } from '../db/client.js'

export async function recoverStudyJobs(database: Database) {
  await database.execute(sql`select notiva_private.recover_study_jobs()`)
}
