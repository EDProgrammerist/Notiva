import type { Request, Response } from 'express'
import { idSchema, validateInput } from '../validators/study-input.js'

export const resourceId = (request: Request) => validateInput(idSchema, request.params.id, 'Invalid resource ID.')
export const requestId = (request: Request) => validateInput(idSchema, request.get('Idempotency-Key'), 'Provide a valid Idempotency-Key header.')

export function success(response: Response, code: 200 | 202, data: unknown) {
  response.status(code).json({ code, status: 'success', data })
}
