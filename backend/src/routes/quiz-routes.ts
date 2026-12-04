import { Router } from 'express'
import { quizController } from '../controllers/quiz-controller.js'
import type { quizService } from '../services/quiz-service.js'

export function quizRoutes(quizzes: ReturnType<typeof quizService>) {
  const router = Router()
  const controller = quizController(quizzes)
  router.post('/generate-quiz', controller.start)
  router.get('/get-quiz/:id', controller.get)
  router.get('/get-quizzes', controller.list)
  router.post('/submit-attempt/:id', controller.submit)
  router.get('/get-attempts/:id', controller.getAttempt)
  router.post('/delete-quiz/:id', controller.remove)
  return router
}
