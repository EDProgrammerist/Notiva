import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import type { Database, Transaction } from '../db/client.js'
import { attempts, questions, quizzes } from '../db/schema.js'

export const quizFields = {
  id: quizzes.id, noteId: quizzes.noteId, status: quizzes.status, types: quizzes.types,
  requestedCount: quizzes.requestedCount, questionCount: quizzes.questionCount,
  errorMessage: quizzes.errorMessage, createdAt: quizzes.createdAt, updatedAt: quizzes.updatedAt,
}

export const attemptFields = {
  id: attempts.id, quizId: attempts.quizId, score: attempts.score, total: attempts.total, createdAt: attempts.createdAt,
}

export const ownedQuiz = (userId: string, quizId: string) => and(eq(quizzes.userId, userId), eq(quizzes.id, quizId))

export async function findQuiz(database: Pick<Database, 'select'>, userId: string, quizId: string) {
  const [row] = await database.select(quizFields).from(quizzes).where(ownedQuiz(userId, quizId))
  return row
}

export async function findQuizRequest(database: Pick<Database, 'select'>, userId: string, requestId: string) {
  const [row] = await database.select(quizFields).from(quizzes)
    .where(and(eq(quizzes.userId, userId), eq(quizzes.requestId, requestId)))
  return row
}

export async function createQuiz(transaction: Transaction, input: typeof quizzes.$inferInsert) {
  const [row] = await transaction.insert(quizzes).values(input)
    .onConflictDoNothing({ target: [quizzes.userId, quizzes.requestId] }).returning(quizFields)
  return row
}

export async function lockQuiz(database: Pick<Database, 'select'>, userId: string, quizId: string) {
  const [row] = await database.select(quizFields).from(quizzes).where(ownedQuiz(userId, quizId)).for('key share')
  return row
}

export async function publishQuiz(transaction: Transaction, userId: string, quizId: string, supported: Omit<typeof questions.$inferInsert, 'quizId'>[]) {
  const [updated] = await transaction.update(quizzes).set({
    status: 'ready', questionCount: supported.length, updatedAt: new Date(),
  }).where(and(ownedQuiz(userId, quizId), eq(quizzes.status, 'processing'))).returning({ id: quizzes.id })
  if (updated) await transaction.insert(questions).values(supported.map((question) => ({ ...question, quizId })))
}

export async function failQuiz(database: Pick<Database, 'update'>, userId: string, quizId: string, errorMessage: string) {
  await database.update(quizzes).set({ status: 'failed', errorMessage, updatedAt: new Date() })
    .where(and(ownedQuiz(userId, quizId), eq(quizzes.status, 'processing')))
}

export async function deleteQuiz(database: Pick<Database, 'delete'>, userId: string, quizId: string) {
  const [row] = await database.delete(quizzes).where(ownedQuiz(userId, quizId)).returning({ id: quizzes.id })
  return row
}

export async function findSubmission(transaction: Transaction, userId: string, quizId: string, submissionId: string) {
  const [row] = await transaction.select().from(attempts).where(and(
    eq(attempts.userId, userId), eq(attempts.quizId, quizId), eq(attempts.submissionId, submissionId),
  ))
  return row
}

export async function createAttempt(transaction: Transaction, input: typeof attempts.$inferInsert) {
  const [row] = await transaction.insert(attempts).values(input)
    .onConflictDoNothing({ target: [attempts.userId, attempts.quizId, attempts.submissionId] }).returning(attemptFields)
  return row
}

export async function findAttempt(database: Pick<Database, 'select'>, userId: string, attemptId: string) {
  const [row] = await database.select().from(attempts).where(and(eq(attempts.userId, userId), eq(attempts.id, attemptId)))
  return row
}

export function readQuestionKeys(database: Pick<Database, 'select'>, quizId: string) {
  return database.select().from(questions).where(eq(questions.quizId, quizId)).orderBy(asc(questions.position))
}

export function readQuizQuestions(database: Pick<Database, 'select'>, quizId: string) {
  return database.select({
    id: questions.id, position: questions.position, type: questions.type, prompt: questions.prompt, options: questions.options,
  }).from(questions).where(eq(questions.quizId, quizId)).orderBy(asc(questions.position))
}

export async function listUserQuizzes(database: Pick<Database, 'select'>, userId: string) {
  const rows = await database.select(quizFields).from(quizzes).where(eq(quizzes.userId, userId)).orderBy(desc(quizzes.createdAt))
  if (!rows.length) return []

  const history = await database.select(attemptFields).from(attempts).where(and(
    eq(attempts.userId, userId), inArray(attempts.quizId, rows.map(({ id }) => id)),
  )).orderBy(desc(attempts.createdAt))
  const byQuiz = new Map<string, typeof history>()
  for (const attempt of history) {
    const previous = byQuiz.get(attempt.quizId)
    if (previous) previous.push(attempt)
    else byQuiz.set(attempt.quizId, [attempt])
  }
  return rows.map((quiz) => ({ ...quiz, attempts: byQuiz.get(quiz.id) ?? [] }))
}
