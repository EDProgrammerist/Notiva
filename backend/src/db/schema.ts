import { sql } from 'drizzle-orm'
import { index, integer, jsonb, pgEnum, pgPolicy, pgRole, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core'

export const jobStatus = pgEnum('study_job_status', ['processing', 'ready', 'failed'])
export const questionType = pgEnum('study_question_type', ['multiple_choice', 'true_false'])

type QuestionType = (typeof questionType.enumValues)[number]

const studyRole = pgRole('notiva_study').existing()
const studyUserId = sql`(select nullif(current_setting('app.clerk_user_id', true), ''))`

export const notes = pgTable('notes', {
  id: uuid().primaryKey().defaultRandom(),
  userId: text('user_id').notNull(),
  requestId: uuid('request_id'),
  status: jobStatus().notNull().default('processing'),
  transcript: text(),
  pageCount: integer('page_count').notNull(),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('notes_user_created_idx').on(table.userId, table.createdAt),
  unique('notes_request_unique').on(table.userId, table.requestId),
  pgPolicy('notes_owner', {
    to: studyRole,
    using: sql`${table.userId} = ${studyUserId}`,
    withCheck: sql`${table.userId} = ${studyUserId}`,
  }),
]).enableRLS()

export const quizzes = pgTable('quizzes', {
  id: uuid().primaryKey().defaultRandom(),
  userId: text('user_id').notNull(),
  requestId: uuid('request_id'),
  noteId: uuid('note_id').notNull().references(() => notes.id, { onDelete: 'cascade' }),
  status: jobStatus().notNull().default('processing'),
  types: jsonb().$type<QuestionType[]>().notNull(),
  requestedCount: integer('requested_count').notNull(),
  questionCount: integer('question_count'),
  model: text().notNull(),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('quizzes_user_created_idx').on(table.userId, table.createdAt),
  unique('quizzes_request_unique').on(table.userId, table.requestId),
  pgPolicy('quizzes_owner', {
    to: studyRole,
    using: sql`${table.userId} = ${studyUserId}`,
    withCheck: sql`${table.userId} = ${studyUserId} and exists (
      select 1 from ${notes} where ${notes.id} = ${table.noteId} and ${notes.userId} = ${studyUserId}
    )`,
  }),
]).enableRLS()

export const questions = pgTable('questions', {
  id: uuid().primaryKey().defaultRandom(),
  quizId: uuid('quiz_id').notNull().references(() => quizzes.id, { onDelete: 'cascade' }),
  position: integer().notNull(),
  type: questionType().notNull(),
  prompt: text().notNull(),
  options: jsonb().$type<{ id: string; label: string }[]>().notNull(),
  correctAnswerId: text('correct_answer_id').notNull(),
  explanation: text().notNull(),
  sourceQuote: text('source_quote').notNull(),
}, (table) => {
  const ownsQuiz = sql`exists (
    select 1 from ${quizzes} where ${quizzes.id} = ${table.quizId} and ${quizzes.userId} = ${studyUserId}
  )`
  return [
    unique('questions_quiz_position_unique').on(table.quizId, table.position),
    pgPolicy('questions_quiz_owner', { to: studyRole, using: ownsQuiz, withCheck: ownsQuiz }),
  ]
}).enableRLS()

export const attempts = pgTable('attempts', {
  id: uuid().primaryKey().defaultRandom(),
  userId: text('user_id').notNull(),
  quizId: uuid('quiz_id').notNull().references(() => quizzes.id, { onDelete: 'cascade' }),
  submissionId: uuid('submission_id').notNull(),
  answers: jsonb().$type<{ questionId: string; answerId: string }[]>().notNull(),
  score: integer().notNull(),
  total: integer().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('attempts_quiz_created_idx').on(table.quizId, table.createdAt),
  unique('attempts_submission_unique').on(table.userId, table.quizId, table.submissionId),
  pgPolicy('attempts_owner', {
    to: studyRole,
    using: sql`${table.userId} = ${studyUserId}`,
    withCheck: sql`${table.userId} = ${studyUserId} and exists (
      select 1 from ${quizzes} where ${quizzes.id} = ${table.quizId} and ${quizzes.userId} = ${studyUserId}
    )`,
  }),
]).enableRLS()

export const usage = pgTable('ai_usage', {
  id: uuid().primaryKey().defaultRandom(),
  userId: text('user_id').notNull(),
  operation: text().notNull(),
  status: text().notNull(),
  model: text().notNull(),
  latencyMs: integer('latency_ms'),
  inputTokens: integer('input_tokens'),
  outputTokens: integer('output_tokens'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('ai_usage_user_created_idx').on(table.userId, table.createdAt),
  pgPolicy('ai_usage_owner', {
    to: studyRole,
    using: sql`${table.userId} = ${studyUserId}`,
    withCheck: sql`${table.userId} = ${studyUserId}`,
  }),
]).enableRLS()
