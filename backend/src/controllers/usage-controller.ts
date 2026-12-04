import type { Request, Response } from 'express'
import type { Database } from '../db/client.js'
import { readQuota, type AiLimits } from '../repositories/usage-repository.js'
import { success } from './study-response.js'

export function usageController(database: Database, limits: AiLimits) {
  return async function getUsage(_request: Request, response: Response) {
    const { used, projectUsed, resetsAt } = await readQuota(database, response.locals.userId)
    const remaining = Math.max(0, Math.min(limits.user - used, limits.project - projectUsed))
    success(response, 200, { usage: { used, limit: limits.user, remaining, resetsAt } })
  }
}
