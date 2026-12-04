import type { Database } from '../db/client.js'
import { ApiError } from '../lib/api-error.js'
import { GeminiError } from '../lib/gemini.js'
import { beginCall, cancelCall, recordCall, reserveCall, type AiLimits, type AiOperation } from '../repositories/usage-repository.js'

export function requestStudyOutput(database: Database, limits: AiLimits, owner: { userId: string; operation: AiOperation }) {
  return async function run<T>(reservation: string, active: (reader: Pick<Database, 'select'>) => Promise<boolean>, call: () => Promise<{
    value: T; tokens: { inputTokens?: number; outputTokens?: number }
  }>): Promise<T | undefined> {
    let reservationId = reservation
    try {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        if (!await active(database) || !await beginCall(database, limits, owner.userId, reservationId)) return

        const startedAt = Date.now()
        let result: Awaited<ReturnType<typeof call>>
        try {
          result = await call()
        } catch (error) {
          const failure = error instanceof GeminiError ? error : new GeminiError('internal_failure', false)
          const latencyMs = Date.now() - startedAt
          await recordCall(database, reservationId, { ...failure.tokens, status: 'failed', latencyMs })
          console.error({ operation: owner.operation, status: 'failed', category: failure.category, model: limits.model, latencyMs })
          if (attempt > 0 || !failure.retryable) throw failure
          await new Promise((resolve) => setTimeout(resolve, 800))
          const retry = await database.transaction(async (transaction) => {
            if (!await active(transaction)) return
            return reserveCall(transaction, limits, owner.userId, owner.operation)
          })
          if (!retry) return
          reservationId = retry
          continue
        }

        await recordCall(database, reservationId, { ...result.tokens, status: 'succeeded', latencyMs: Date.now() - startedAt })
        return result.value
      }
    } finally {
      await cancelCall(database, reservationId)
    }
  }
}

export function studyFailure(error: unknown) {
  if (error instanceof ApiError) return error.message
  if (error instanceof GeminiError) {
    if (error.category === 'unreadable_notes') return 'We could not read enough text. Try clearer photos of your notes.'
    if (error.category === 'http_429') return 'Gemini is at capacity. Try again later.'
    if (error.category === 'blocked_output') return 'Gemini could not process this material. Try a different set of notes.'
    if (error.category === 'timeout') return 'Gemini did not respond in time. Try again in a few minutes.'
    if (error.category.startsWith('http_5') || error.category === 'transport') {
      return 'Gemini is temporarily unavailable. Try again in a few minutes.'
    }
    return 'Gemini could not finish the request. Try again later.'
  }
  console.error({ operation: 'study job', errorType: error instanceof Error ? error.name : 'UnknownError' })
  return 'The request could not finish. Try again.'
}
