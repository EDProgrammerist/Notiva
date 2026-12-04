import { getAuth } from '@clerk/express'
import type { NextFunction, Request, Response } from 'express'

export function requireBearerToken(request: Request, response: Response, next: NextFunction) {
  if (!/^Bearer \S+$/i.test(request.get('Authorization') ?? '')) {
    response.status(401).json({ code: 401, status: 'error', message: 'Authentication required' })
    return
  }

  next()
}

export function requireUser(request: Request, response: Response, next: NextFunction) {
  const auth = getAuth(request, { acceptsToken: 'session_token' })
  if (!auth.isAuthenticated || !auth.userId) {
    response.status(401).json({ code: 401, status: 'error', message: 'Authentication required' })
    return
  }

  response.locals.userId = auth.userId
  next()
}
