import type { Request, Response } from 'express'
import type { Database } from '../db/client.js'
import type { ObjectStorage } from '../lib/object-storage.js'
import { checkReadiness } from '../services/readiness-service.js'

export function liveness(_request: Request, response: Response) {
  response.json({ code: 200, status: 'success', message: 'API is healthy', timestamp: new Date().toISOString() })
}

export function readiness(database: Database, storage: ObjectStorage) {
  return async function readinessHandler(_request: Request, response: Response) {
    const checks = await checkReadiness(database, storage)
    const ready = checks.postgres === 'ready' && checks.objectStorage === 'ready'
    const code = ready ? 200 : 503
    response.status(code).json({ code, status: ready ? 'success' : 'error', data: checks })
  }
}
