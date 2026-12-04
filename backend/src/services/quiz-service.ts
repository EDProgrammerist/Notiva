import type { z } from 'zod'
import type { Database } from '../db/client.js'
import type { attempts } from '../db/schema.js'
import { requestStudyOutput, studyFailure } from '../jobs/ai-call.js'
import type { createStudyQueue } from '../jobs/study-queue.js'
import { ApiError } from '../lib/api-error.js'
import type { Gemini } from '../lib/gemini.js'
import { lockNote } from '../repositories/note-repository.js'
import {
  createAttempt, createQuiz, deleteQuiz, failQuiz, findAttempt, findQuiz, findQuizRequest, findSubmission,
  listUserQuizzes, lockQuiz, publishQuiz, readQuestionKeys, readQuizQuestions,
} from '../repositories/quiz-repository.js'
import { reserveCall, type AiLimits } from '../repositories/usage-repository.js'
import { MIN_QUESTIONS, type attemptInputSchema, type quizInputSchema } from '../validators/study-input.js'
import { reviewAnswers, supportedQuestions } from './quiz-content.js'

export function quizService(database: Database, limits: AiLimits, schedule: ReturnType<typeof createStudyQueue>, gemini?: Gemini) {
  return {
    list: (userId: string) => listUserQuizzes(database, userId),
    async get(userId: string, quizId: string) {
      const quiz = await findQuiz(database, userId, quizId)
      if (!quiz) throw new ApiError(404, 'Quiz not found.')
      return { ...quiz, questions: quiz.status === 'ready' ? await readQuizQuestions(database, quizId) : [] }
    },
    async start(userId: string, requestId: string, input: z.infer<typeof quizInputSchema>) {
      const existing = await findQuizRequest(database, userId, requestId)
      if (existing) return existing
      if (!gemini) throw new ApiError(503, 'Quiz generation is temporarily unavailable.')

      return schedule(() => database.transaction(async (transaction) => {
        const note = await lockNote(transaction, userId, input.noteId)
        if (!note) throw new ApiError(404, 'Note not found.')
        if (note.status !== 'ready' || !note.transcript) throw new ApiError(409, 'Review your transcript before creating a quiz.')
        const transcript = note.transcript

        const quiz = await createQuiz(transaction, {
          userId, requestId, noteId: note.id, model: limits.model, types: input.types, requestedCount: input.count,
        })
        if (!quiz) {
          const duplicate = await findQuizRequest(transaction, userId, requestId)
          if (!duplicate) throw new ApiError(409, 'This quiz was removed. Review your transcript before trying again.')
          return { value: duplicate }
        }

        const reservation = await reserveCall(transaction, limits, userId, 'generation')
        return {
          value: quiz,
          job: async () => {
            const request = requestStudyOutput(database, limits, { userId, operation: 'generation' })
            try {
              const proposed = await request(reservation, async (reader) => (await lockQuiz(reader, userId, quiz.id))?.status === 'processing',
                () => gemini.makeQuiz(transcript, input.count, input.types))
              if (proposed === undefined) return
              const supported = supportedQuestions(transcript, proposed, input.types, input.count)
              if (supported.length < MIN_QUESTIONS) {
                throw new ApiError(422, 'These notes supported fewer than 10 questions. Add more detail to the transcript and try again.')
              }
              if (input.types.some((type) => !supported.some((question) => question.type === type))) {
                throw new ApiError(422, 'These notes did not support both question types. Choose one type or add more detail and try again.')
              }

              await publishQuiz(database, userId, quiz.id, supported)
            } catch (error) {
              await failQuiz(database, userId, quiz.id, studyFailure(error))
            }
          },
        }
      }))
    },
    async submit(userId: string, quizId: string, input: z.infer<typeof attemptInputSchema>) {
      return database.transaction(async (transaction) => {
        const quiz = await lockQuiz(transaction, userId, quizId)
        if (!quiz) throw new ApiError(404, 'Quiz not found.')
        if (quiz.status !== 'ready') throw new ApiError(409, 'This quiz is not ready yet.')

        const items = await readQuestionKeys(transaction, quizId)
        const existing = await findSubmission(transaction, userId, quizId, input.submissionId)
        if (existing) return { attempt: pickAttempt(existing), review: reviewAnswers(items, existing.answers) }

        const review = reviewAnswers(items, input.answers)
        const attempt = await createAttempt(transaction, {
          userId, quizId, submissionId: input.submissionId, answers: input.answers,
          score: review.filter((answer) => answer.isCorrect).length, total: items.length,
        })
        if (attempt) return { attempt, review }
        const recorded = await findSubmission(transaction, userId, quizId, input.submissionId)
        if (!recorded) throw new Error('The attempt could not be recovered after a concurrent submission.')
        return { attempt: pickAttempt(recorded), review: reviewAnswers(items, recorded.answers) }
      })
    },
    async getAttempt(userId: string, attemptId: string) {
      const recorded = await findAttempt(database, userId, attemptId)
      if (!recorded) throw new ApiError(404, 'Attempt not found.')
      const items = await readQuestionKeys(database, recorded.quizId)
      if (!items.length) throw new ApiError(404, 'Attempt not found.')
      return { attempt: pickAttempt(recorded), review: reviewAnswers(items, recorded.answers) }
    },
    async remove(userId: string, quizId: string) {
      const deleted = await deleteQuiz(database, userId, quizId)
      if (!deleted) throw new ApiError(404, 'Quiz not found.')
    },
  }
}

function pickAttempt({ id, quizId, score, total, createdAt }: typeof attempts.$inferSelect) {
  return { id, quizId, score, total, createdAt }
}
