import { defineConfig } from 'drizzle-kit'
import { loadEnvironment } from './src/config/load-env'
import { requireVerifiedTls } from './src/db/connection-url'

loadEnvironment()
const connectionString = process.env.DATABASE_URL_UNPOOLED

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: connectionString ? { url: requireVerifiedTls(connectionString) } : undefined,
})
