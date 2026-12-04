import { fileURLToPath } from 'node:url'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { loadEnvironment } from '../config/load-env.js'
import { createDatabase } from './client.js'

loadEnvironment()
const connectionString = process.env.DATABASE_URL_UNPOOLED
if (!connectionString) throw new Error('DATABASE_URL_UNPOOLED is required to apply migrations.')

const database = createDatabase(connectionString)
try {
  await migrate(database.db, {
    migrationsFolder: fileURLToPath(new URL('../../drizzle/', import.meta.url)),
  })
  console.log('Drizzle migrations applied successfully.')
} catch (error) {
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error
  const code = cause && typeof cause === 'object' && 'code' in cause ? cause.code : undefined
  console.error({ operation: 'apply Drizzle migrations', errorType: cause instanceof Error ? cause.name : 'UnknownError', code })
  process.exitCode = 1
} finally {
  await database.close()
}
