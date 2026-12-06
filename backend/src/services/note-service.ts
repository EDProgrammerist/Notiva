import { withStudyUser, type Database } from '../db/client.js'
import { requestStudyOutput, studyFailure } from '../jobs/ai-call.js'
import type { createStudyQueue } from '../jobs/study-queue.js'
import { ApiError } from '../lib/api-error.js'
import type { Gemini } from '../lib/gemini.js'
import type { StudyImage } from '../middlewares/upload-middleware.js'
import { createNote, deleteNote, editReadyNote, findNote, findNoteRequest, lockNote, updateJobNote } from '../repositories/note-repository.js'
import { reserveCall, type AiLimits } from '../repositories/usage-repository.js'

export function noteService(database: Database, limits: AiLimits, schedule: ReturnType<typeof createStudyQueue>, gemini?: Gemini) {
  return {
    async get(userId: string, noteId: string) {
      const note = await withStudyUser(database, userId, (transaction) => findNote(transaction, userId, noteId))
      if (!note) throw new ApiError(404, 'Note not found.')
      return note
    },
    async start(userId: string, requestId: string, images: StudyImage[]) {
      const existing = await withStudyUser(database, userId, (transaction) => findNoteRequest(transaction, userId, requestId))
      if (existing) return existing
      if (!gemini) throw new ApiError(503, 'Transcription is temporarily unavailable.')

      return schedule(() => withStudyUser(database, userId, async (transaction) => {
        const note = await createNote(transaction, { userId, requestId, pageCount: images.length })
        if (!note) {
          const duplicate = await findNoteRequest(transaction, userId, requestId)
          if (!duplicate) throw new ApiError(409, 'This upload was removed. Select your photos again.')
          return { value: duplicate }
        }

        const reservation = await reserveCall(transaction, limits, userId, 'transcription')
        return {
          value: note,
          job: async () => {
            const request = requestStudyOutput(database, limits, { userId, operation: 'transcription' })
            try {
              const transcript = await request(reservation, async (reader) => (await lockNote(reader, userId, note.id))?.status === 'processing',
                () => gemini.transcribe(images))
              if (transcript === undefined) return
              await withStudyUser(database, userId, (transaction) =>
                updateJobNote(transaction, userId, note.id, { transcript, status: 'ready' }))
            } catch (error) {
              await withStudyUser(database, userId, (transaction) =>
                updateJobNote(transaction, userId, note.id, { status: 'failed', errorMessage: studyFailure(error) }))
            }
          },
        }
      }))
    },
    async edit(userId: string, noteId: string, transcript: string) {
      return withStudyUser(database, userId, async (transaction) => {
        const note = await editReadyNote(transaction, userId, noteId, transcript)
        if (note) return note
        if (!await findNote(transaction, userId, noteId)) throw new ApiError(404, 'Note not found.')
        throw new ApiError(409, 'Only a ready transcript can be edited.')
      })
    },
    async remove(userId: string, noteId: string) {
      const deleted = await withStudyUser(database, userId, (transaction) => deleteNote(transaction, userId, noteId))
      if (!deleted) throw new ApiError(404, 'Note not found.')
    },
  }
}
