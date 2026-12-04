import { Router } from 'express'
import { listNotes, noteController } from '../controllers/note-controller.js'
import type { Database } from '../db/client.js'
import { acceptPhotoUpload } from '../middlewares/upload-middleware.js'
import type { noteService } from '../services/note-service.js'

export function noteRoutes(database: Database, notes: ReturnType<typeof noteService>) {
  const router = Router()
  const controller = noteController(notes)
  router.get('/get-notes', listNotes(database))
  router.post('/upload-notes', acceptPhotoUpload(), controller.upload)
  router.get('/get-note/:id', controller.get)
  router.post('/update-transcript/:id', controller.edit)
  router.post('/delete-note/:id', controller.remove)
  return router
}
