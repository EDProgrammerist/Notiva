import { fileURLToPath } from 'node:url'
import cors from 'cors'
import express, { type ErrorRequestHandler } from 'express'
import helmet from 'helmet'
import type { Environment } from './config/env.js'
import type { Database } from './db/client.js'
import type { ObjectStorage } from './lib/object-storage.js'
import { healthRoutes } from './routes/health-routes.js'
import { noteRoutes } from './routes/note-routes.js'

export function createApp(database: Database, storage: ObjectStorage, env: Environment) {
  const app = express()
  app.disable('x-powered-by')
  app.use('/api', helmet(), cors({ origin: env.FRONTEND_URL }))
  app.use('/api/health', healthRoutes(database, storage))
  app.use('/api/notes/v1', noteRoutes(database, {
    frontendUrl: env.FRONTEND_URL,
    publishableKey: env.CLERK_PUBLISHABLE_KEY,
    secretKey: env.CLERK_SECRET_KEY,
  }))
  app.use('/api', (_request, response) => {
    response.status(404).json({ code: 404, status: 'error', message: 'Route not found' })
  })

  const frontend = fileURLToPath(new URL('../../frontend/dist/', import.meta.url))
  const index = fileURLToPath(new URL('../../frontend/dist/index.html', import.meta.url))
  app.use(express.static(frontend))
  app.get('/{*path}', (_request, response) => response.sendFile(index))

  const handleError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
    if (response.headersSent) {
      next(error)
      return
    }
    console.error({ operation: 'request', errorType: error instanceof Error ? error.name : 'UnknownError' })
    response.status(500).json({ code: 500, status: 'error', message: 'The server could not complete the request' })
  }
  app.use(handleError)

  return app
}
