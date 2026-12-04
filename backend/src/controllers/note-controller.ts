import type { Request, Response } from 'express'
import type { Database } from '../db/client.js'
import { listUserNotes } from '../repositories/note-repository.js'

export function listNotes(database: Database) {
  return async function listNotesHandler(_request: Request, response: Response<unknown, { userId: string }>) {
    const rows = await listUserNotes(database, response.locals.userId)
    response.json({ code: 200, status: 'success', data: { notes: rows } })
  }
}
