import type { z } from 'zod'
import { withStudyUser, type Database } from '../db/client.js'
import type { attempts } from '../db/schema.js'
import { requestStudyOutput, studyFailure } from '../jobs/ai-call.js'
import type { createStudyQueue } from '../jobs/study-queue.js'
import { ApiError } from '../lib/api-error.js'
import { GeminiError, type Gemini, type GeneratedQuestion } from '../lib/gemini.js'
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
    list: (userId: string) => withStudyUser(database, userId, (transaction) => listUserQuizzes(transaction, userId)),
    async get(userId: string, quizId: string) {
      return withStudyUser(database, userId, async (transaction) => {
        const quiz = await findQuiz(transaction, userId, quizId)
        if (!quiz) throw new ApiError(404, 'Quiz not found.')
        return { ...quiz, questions: quiz.status === 'ready' ? await readQuizQuestions(transaction, quizId) : [] }
      })
    },
    async start(userId: string, requestId: string, input: z.infer<typeof quizInputSchema>) {
      const existing = await withStudyUser(database, userId, (transaction) => findQuizRequest(transaction, userId, requestId))
      if (existing) return existing
      if (!gemini) throw new ApiError(503, 'Quiz generation is temporarily unavailable.')

      return schedule(() => withStudyUser(database, userId, async (transaction) => {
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
              const candidates: GeneratedQuestion[] = []
              const supported = await request(reservation, async (reader) => (await lockQuiz(reader, userId, quiz.id))?.status === 'processing', async () => {
                const { value, tokens } = await gemini.makeQuiz(transcript, input.count, input.types)
                candidates.push(...value)
                const accepted = supportedQuestions(transcript, candidates, input.types, input.count)
                if (accepted.length < MIN_QUESTIONS && candidates.length > accepted.length) {
                  throw new GeminiError('invalid_quiz_questions', true, tokens)
                }
                return { value: accepted, tokens }
              })
              if (supported === undefined) return
              if (supported.length < MIN_QUESTIONS) {
                throw new ApiError(422, 'These notes supported fewer than 10 questions. Add more detail to the transcript and try again.')
              }
              if (input.types.some((type) => !supported.some((question) => question.type === type))) {
                throw new ApiError(422, 'These notes did not support both question types. Choose one type or add more detail and try again.')
              }

              await withStudyUser(database, userId, (transaction) => publishQuiz(transaction, userId, quiz.id, supported))
            } catch (error) {
              await withStudyUser(database, userId, (transaction) => failQuiz(transaction, userId, quiz.id, studyFailure(error)))
            }
          },
        }
      }))
    },
    async submit(userId: string, quizId: string, input: z.infer<typeof attemptInputSchema>) {
      return withStudyUser(database, userId, async (transaction) => {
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
      return withStudyUser(database, userId, async (transaction) => {
        const recorded = await findAttempt(transaction, userId, attemptId)
        if (!recorded) throw new ApiError(404, 'Attempt not found.')
        const items = await readQuestionKeys(transaction, recorded.quizId)
        if (!items.length) throw new ApiError(404, 'Attempt not found.')
        return { attempt: pickAttempt(recorded), review: reviewAnswers(items, recorded.answers) }
      })
    },
    async remove(userId: string, quizId: string) {
      const deleted = await withStudyUser(database, userId, (transaction) => deleteQuiz(transaction, userId, quizId))
      if (!deleted) throw new ApiError(404, 'Quiz not found.')
    },
  }
}

function pickAttempt({ id, quizId, score, total, createdAt }: typeof attempts.$inferSelect) {
  return { id, quizId, score, total, createdAt }
}
