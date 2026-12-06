import type { Request, Response } from 'express'
import { z } from 'zod'
import { withStudyUser, type Database } from '../db/client.js'
import { validatePhotos } from '../middlewares/upload-middleware.js'
import { listUserNotes } from '../repositories/note-repository.js'
import type { noteService } from '../services/note-service.js'
import { transcriptSchema, validateInput } from '../validators/study-input.js'
import { resourceId, requestId, success } from './study-response.js'

const transcriptInput = z.object({ transcript: transcriptSchema }).strict()

export function listNotes(database: Database) {
  return async function listNotesHandler(_request: Request, response: Response<unknown, { userId: string }>) {
    const { userId } = response.locals
    const rows = await withStudyUser(database, userId, (transaction) => listUserNotes(transaction, userId))
    response.json({ code: 200, status: 'success', data: { notes: rows } })
  }
}

export function noteController(notes: ReturnType<typeof noteService>) {
  return {
    async upload(request: Request, response: Response) {
      const note = await notes.start(response.locals.userId, requestId(request), await validatePhotos(request.files))
      success(response, note.status === 'processing' ? 202 : 200, { note })
    },
    async get(request: Request, response: Response) {
      success(response, 200, { note: await notes.get(response.locals.userId, resourceId(request)) })
    },
    async edit(request: Request, response: Response) {
      const { transcript } = validateInput(transcriptInput, request.body, 'Enter a transcript between 40 and 30,000 characters.')
      success(response, 200, { note: await notes.edit(response.locals.userId, resourceId(request), transcript) })
    },
    async remove(request: Request, response: Response) {
      await notes.remove(response.locals.userId, resourceId(request))
      success(response, 200, { deleted: true })
    },
  }
}
