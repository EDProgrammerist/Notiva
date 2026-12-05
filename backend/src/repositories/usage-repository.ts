import { and, eq, sql } from 'drizzle-orm'
import type { Database, Transaction } from '../db/client.js'
import { usage } from '../db/schema.js'
import { ApiError } from '../lib/api-error.js'

export type AiOperation = 'transcription' | 'generation'
export type AiLimits = { model: string; user: number | null; project: number | null }

export async function readQuota(database: Pick<Database, 'execute'>, userId: string) {
  const { rows } = await database.execute<{ used: number; projectUsed: number; startsAt: string | Date; resetsAt: string | Date }>(sql`
    with day as (
      select date_trunc('day', statement_timestamp() at time zone 'America/Los_Angeles') as midnight
    ), limits as (
      select midnight at time zone 'America/Los_Angeles' as starts_at,
        (midnight + interval '1 day') at time zone 'America/Los_Angeles' as resets_at from day
    )
    select limits.starts_at as "startsAt", limits.resets_at as "resetsAt",
      count(ai_usage.id) filter (where ai_usage.user_id = ${userId})::int as used,
      count(ai_usage.id)::int as "projectUsed"
    from limits left join ai_usage on ai_usage.created_at >= limits.starts_at
      and ai_usage.created_at < limits.resets_at and ai_usage.status <> 'cancelled'
    group by limits.starts_at, limits.resets_at
  `)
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
  checkCapacity(await readQuota(transaction, userId), limits)
  const [reservation] = await transaction.insert(usage).values({
    userId, operation, model: limits.model, status: 'reserved', createdAt: sql`statement_timestamp()`,
  }).returning({ id: usage.id })
  return reservation.id
}

export async function beginCall(database: Database, limits: AiLimits, userId: string, reservationId: string) {
  return database.transaction(async (transaction) => {
    await transaction.execute(sql`select pg_advisory_xact_lock(70480, 1)`)
    const [reservation] = await transaction.select({ createdAt: usage.createdAt }).from(usage).where(and(
      eq(usage.id, reservationId), eq(usage.userId, userId), eq(usage.status, 'reserved'),
    )).for('update')
    if (!reservation) return false

    const quota = await readQuota(transaction, userId)
    const newDay = reservation.createdAt < quota.startsAt
    if (newDay) checkCapacity(quota, limits)
    await transaction.update(usage).set({
      status: 'running', createdAt: newDay ? sql`statement_timestamp()` : reservation.createdAt,
    }).where(eq(usage.id, reservationId))
    return true
  })
}

export async function cancelCall(database: Database, reservationId: string) {
  await database.update(usage).set({ status: 'cancelled' })
    .where(and(eq(usage.id, reservationId), eq(usage.status, 'reserved')))
}

export async function recordCall(database: Database, reservationId: string, outcome: {
  status: 'succeeded' | 'failed'; latencyMs: number; inputTokens?: number; outputTokens?: number
}) {
  await database.update(usage).set(outcome).where(eq(usage.id, reservationId))
}
