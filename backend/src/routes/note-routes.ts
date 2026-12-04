import { clerkMiddleware } from '@clerk/express'
import { Router } from 'express'
import { listNotes } from '../controllers/note-controller.js'
import type { Database } from '../db/client.js'
import { requireBearerToken, requireUser } from '../middlewares/auth-middleware.js'

interface NoteAuthConfig {
  publishableKey?: string
  secretKey?: string
  frontendUrl: string
}

export function noteRoutes(database: Database, auth: NoteAuthConfig) {
  const router = Router()
  const { secretKey, publishableKey, frontendUrl } = auth

  if (!secretKey || !publishableKey) {
    router.get('/get-notes', requireBearerToken, (_request, response) => {
      response.status(503).json({ code: 503, status: 'error', message: 'Authentication is unavailable' })
    })
    return router
  }

  router.get('/get-notes', requireBearerToken, clerkMiddleware({
    publishableKey,
    secretKey,
    authorizedParties: [frontendUrl],
  }), requireUser, listNotes(database))
  return router
}
