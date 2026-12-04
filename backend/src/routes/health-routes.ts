import { Router } from 'express'
import { liveness, readiness } from '../controllers/health-controller.js'
import type { Database } from '../db/client.js'
import type { ObjectStorage } from '../lib/object-storage.js'

export function healthRoutes(database: Database, storage: ObjectStorage) {
  const router = Router()
  router.get('/', liveness)
  router.get('/ready', readiness(database, storage))
  return router
}
