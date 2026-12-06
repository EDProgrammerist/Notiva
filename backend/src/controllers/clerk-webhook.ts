import { verifyWebhook } from '@clerk/express/webhooks'
import { eq } from 'drizzle-orm'
import type { Request, Response } from 'express'
import { withStudyUser, type Database } from '../db/client.js'
import { notes, usage } from '../db/schema.js'
import { ApiError } from '../lib/api-error.js'
import { success } from './study-response.js'

export function clerkWebhook(database: Database, signingSecret: string | undefined) {
  return async function handleWebhook(request: Request, response: Response) {
    if (!signingSecret) throw new ApiError(503, 'The Clerk webhook is unavailable.')
    const event = await verifyWebhook(request, { signingSecret }).catch(() => {
      throw new ApiError(400, 'Invalid webhook signature.')
    })
    if (event.type === 'user.deleted') {
      const userId = event.data.id
      if (!userId) throw new ApiError(400, 'Missing deleted user ID.')
      await withStudyUser(database, userId, async (transaction) => {
        await transaction.delete(notes).where(eq(notes.userId, userId))
        await transaction.delete(usage).where(eq(usage.userId, userId))
      })
    }
    success(response, 200, { received: true })
  }
}
