import type { Request, Response } from 'express'
import { withStudyUser, type Database } from '../db/client.js'
import { readQuota, type AiLimits } from '../repositories/usage-repository.js'
import { success } from './study-response.js'

export function usageController(database: Database, limits: AiLimits) {
  return async function getUsage(_request: Request, response: Response) {
    const { used, projectUsed, resetsAt } = await withStudyUser(database, response.locals.userId, readQuota)
    const userRemaining = limits.user === null ? Infinity : limits.user - used
    const projectRemaining = limits.project === null ? Infinity : limits.project - projectUsed
    const remaining = Math.min(userRemaining, projectRemaining)
    success(response, 200, {
      usage: { used, limit: limits.user, remaining: remaining === Infinity ? null : Math.max(0, remaining), resetsAt },
    })
  }
}
