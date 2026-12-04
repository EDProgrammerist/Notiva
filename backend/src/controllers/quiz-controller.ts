import type { Request, Response } from 'express'
import type { quizService } from '../services/quiz-service.js'
import { attemptInputSchema, quizInputSchema, validateInput } from '../validators/study-input.js'
import { requestId, resourceId, success } from './study-response.js'

export function quizController(quizzes: ReturnType<typeof quizService>) {
  return {
    async start(request: Request, response: Response) {
      const input = validateInput(quizInputSchema, request.body, 'Choose 10–30 questions and at least one supported question type.')
      const quiz = await quizzes.start(response.locals.userId, requestId(request), input)
      success(response, quiz.status === 'processing' ? 202 : 200, { quiz })
    },
    async get(request: Request, response: Response) {
      success(response, 200, { quiz: await quizzes.get(response.locals.userId, resourceId(request)) })
    },
    async list(_request: Request, response: Response) {
      success(response, 200, { quizzes: await quizzes.list(response.locals.userId) })
    },
    async submit(request: Request, response: Response) {
      const input = validateInput(attemptInputSchema, request.body, 'Submit one valid answer ID for each question.')
      success(response, 200, await quizzes.submit(response.locals.userId, resourceId(request), input))
    },
    async getAttempt(request: Request, response: Response) {
      success(response, 200, await quizzes.getAttempt(response.locals.userId, resourceId(request)))
    },
    async remove(request: Request, response: Response) {
      await quizzes.remove(response.locals.userId, resourceId(request))
      success(response, 200, { deleted: true })
    },
  }
}
