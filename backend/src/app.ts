import { fileURLToPath } from 'node:url'
import { clerkMiddleware } from '@clerk/express'
import cors from 'cors'
import express, { type ErrorRequestHandler, Router } from 'express'
import helmet from 'helmet'
import type { Environment } from './config/env.js'
import { clerkWebhook } from './controllers/clerk-webhook.js'
import { usageController } from './controllers/usage-controller.js'
import type { Database } from './db/client.js'
import { createStudyQueue } from './jobs/study-queue.js'
import { ApiError } from './lib/api-error.js'
import { createGemini } from './lib/gemini.js'
import type { ObjectStorage } from './lib/object-storage.js'
import { requireBearerToken, requireUser } from './middlewares/auth-middleware.js'
import { healthRoutes } from './routes/health-routes.js'
import { noteRoutes } from './routes/note-routes.js'
import { quizRoutes } from './routes/quiz-routes.js'
import { noteService } from './services/note-service.js'
import { quizService } from './services/quiz-service.js'

export function createApp(database: Database, storage: ObjectStorage, env: Environment) {
  const app = express()
  app.disable('x-powered-by')
  app.use('/api', helmet(), cors({ origin: env.FRONTEND_URL }))
  app.use('/api/health', healthRoutes(database, storage))
  app.post('/api/webhooks/clerk', express.raw({ type: 'application/json', limit: '64kb' }), clerkWebhook(database, env.CLERK_WEBHOOK_SIGNING_SECRET))

  const limits = { model: env.GEMINI_MODEL, user: env.DAILY_USER_AI_LIMIT, project: env.DAILY_PROJECT_AI_LIMIT }
  const gemini = env.GEMINI_API_KEY ? createGemini(env.GEMINI_API_KEY, limits.model) : undefined
  const schedule = createStudyQueue()
  const study = Router()
  const authorize = Router()
  authorize.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store')
    next()
  })
  authorize.use(requireBearerToken)
  if (env.CLERK_PUBLISHABLE_KEY && env.CLERK_SECRET_KEY) {
    const frontendOrigin = new URL(env.FRONTEND_URL)
    const localDevelopment = env.CLERK_PUBLISHABLE_KEY.startsWith('pk_test_')
      && ['localhost', '127.0.0.1', '[::1]'].includes(frontendOrigin.hostname)
    authorize.use(clerkMiddleware({
      publishableKey: env.CLERK_PUBLISHABLE_KEY,
      secretKey: env.CLERK_SECRET_KEY,
      authorizedParties: [frontendOrigin.origin],
      // A fresh Clerk token can lead the local development clock by a few seconds.
      clockSkewInMs: localDevelopment ? 15_000 : undefined,
    }), requireUser)
  } else {
    authorize.use((_request, _response, next) => next(new ApiError(503, 'Authentication is unavailable.')))
  }
  authorize.use(express.json({ limit: '256kb' }))
  study.use('/notes/v1', authorize, noteRoutes(database, noteService(database, limits, schedule, gemini)))
  study.use('/quizzes/v1', authorize, quizRoutes(quizService(database, limits, schedule, gemini)))
  study.get('/usage/v1/get-usage', authorize, usageController(database, limits))
  app.use('/api', study)
  app.use('/api', (_request, response) => {
    response.status(404).json({ code: 404, status: 'error', message: 'Route not found' })
  })

  const frontend = fileURLToPath(new URL('../../frontend/dist/', import.meta.url))
  const index = fileURLToPath(new URL('../../frontend/dist/index.html', import.meta.url))
  app.use(express.static(frontend))
  app.get('/{*path}', (_request, response) => response.sendFile(index))

  const handleError: ErrorRequestHandler = (error: unknown, request, response, next) => {
    if (response.headersSent) {
      next(error)
      return
    }
    if (error instanceof ApiError) {
      if (error.retryAt) response.set('Retry-After', String(Math.max(1, Math.ceil((error.retryAt.getTime() - Date.now()) / 1000))))
      response.status(error.status).json({ code: error.status, status: 'error', message: error.message, retryAt: error.retryAt?.toISOString() })
      return
    }
    if (error && typeof error === 'object' && 'type' in error) {
      if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
        const code = error.type === 'entity.parse.failed' ? 400 : 413
        response.status(code).json({ code, status: 'error', message: code === 400 ? 'Invalid JSON body.' : 'Request body is too large.' })
        return
      }
    }
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error
    const code = cause && typeof cause === 'object' && 'code' in cause ? cause.code : undefined
    console.error({
      operation: 'request',
      method: request.method,
      route: request.route?.path,
      errorType: cause instanceof Error ? cause.name : 'UnknownError',
      code: typeof code === 'string' && /^[A-Z0-9_]{3,32}$/.test(code) ? code : undefined,
    })
    response.status(500).json({ code: 500, status: 'error', message: 'The server could not complete the request' })
  }
  app.use(handleError)

  return app
}
