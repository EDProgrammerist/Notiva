import { and, eq, sql } from 'drizzle-orm'
import type { Transaction } from '../db/client.js'
import { usage } from '../db/schema.js'
import { ApiError } from '../lib/api-error.js'

export type AiOperation = 'transcription' | 'generation'
export type AiLimits = { model: string; user: number | null; project: number | null }

export async function readQuota(transaction: Transaction) {
  const { rows } = await transaction.execute<{ used: number; projectUsed: number; startsAt: string | Date; resetsAt: string | Date }>(
    sql`select * from notiva_private.read_ai_quota()`,
  )
  const { used, projectUsed, startsAt, resetsAt } = rows[0]
  return { used, projectUsed, startsAt: new Date(startsAt), resetsAt: new Date(resetsAt) }
}

function checkCapacity(quota: Awaited<ReturnType<typeof readQuota>>, limits: AiLimits) {
  if (limits.user !== null && quota.used >= limits.user) {
    throw new ApiError(429, 'You used your daily AI allowance.', quota.resetsAt)
  }
  if (limits.project !== null && quota.projectUsed >= limits.project) {
    throw new ApiError(429, 'The pilot reached its shared daily AI limit.', quota.resetsAt)
  }
}

export async function reserveCall(transaction: Transaction, limits: AiLimits, userId: string, operation: AiOperation) {
  await transaction.execute(sql`select pg_advisory_xact_lock(70480, 1)`)
  checkCapacity(await readQuota(transaction), limits)
  const [reservation] = await transaction.insert(usage).values({
    userId, operation, model: limits.model, status: 'reserved', createdAt: sql`statement_timestamp()`,
  }).returning({ id: usage.id })
  return reservation.id
}

export async function beginCall(transaction: Transaction, limits: AiLimits, userId: string, reservationId: string) {
  await transaction.execute(sql`select pg_advisory_xact_lock(70480, 1)`)
  const [reservation] = await transaction.select({ createdAt: usage.createdAt }).from(usage).where(and(
    eq(usage.id, reservationId), eq(usage.userId, userId), eq(usage.status, 'reserved'),
  )).for('update')
  if (!reservation) return false

  const quota = await readQuota(transaction)
  const newDay = reservation.createdAt < quota.startsAt
  if (newDay) checkCapacity(quota, limits)
  await transaction.update(usage).set({
    status: 'running', createdAt: newDay ? sql`statement_timestamp()` : reservation.createdAt,
  }).where(eq(usage.id, reservationId))
  return true
}

export async function cancelCall(transaction: Transaction, userId: string, reservationId: string) {
  await transaction.update(usage).set({ status: 'cancelled' })
    .where(and(eq(usage.id, reservationId), eq(usage.userId, userId), eq(usage.status, 'reserved')))
}

export async function recordCall(transaction: Transaction, userId: string, reservationId: string, outcome: {
  status: 'succeeded' | 'failed'; latencyMs: number; inputTokens?: number; outputTokens?: number
}) {
  await transaction.update(usage).set(outcome).where(and(eq(usage.id, reservationId), eq(usage.userId, userId)))
}
