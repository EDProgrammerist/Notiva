import { requireStudyRls, type Database } from '../db/client.js'
import type { ObjectStorage } from '../lib/object-storage.js'

export async function checkReadiness(database: Database, storage: ObjectStorage) {
  const [postgres, objectStorage] = await Promise.allSettled([
    requireStudyRls(database),
    storage.checkBucket(),
  ])

  return {
    postgres: postgres.status === 'fulfilled' ? 'ready' : 'unavailable',
    objectStorage: objectStorage.status === 'fulfilled' ? 'ready' : 'unavailable',
  } as const
}
