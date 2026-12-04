import { createDatabase } from '../db/client.js'
import { createObjectStorage } from '../lib/object-storage.js'
import type { Environment } from './env.js'

export function openServices(env: Environment) {
  const database = createDatabase(env.DATABASE_URL)
  const storage = createObjectStorage({
    endpoint: env.AWS_ENDPOINT_URL_S3,
    region: env.AWS_REGION,
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    requestHandler: { connectionTimeout: 5_000, requestTimeout: 10_000 },
    credentials: {
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      sessionToken: env.AWS_SESSION_TOKEN,
    },
  }, env.NEON_STORAGE_BUCKET)

  return { database, storage }
}
