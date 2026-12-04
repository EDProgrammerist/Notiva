import { eq } from 'drizzle-orm'
import type { Database } from '../db/client.js'
import { notes, quizzes, usage } from '../db/schema.js'

export async function recoverStudyJobs(database: Database) {
  await database.transaction(async (transaction) => {
    const updatedAt = new Date()
    await transaction.update(notes).set({
      status: 'failed', updatedAt, errorMessage: 'Transcription was interrupted. Upload your photos again.',
    }).where(eq(notes.status, 'processing'))
    await transaction.update(quizzes).set({
      status: 'failed', updatedAt, errorMessage: 'Generation was interrupted. Return to your notes to try again.',
    }).where(eq(quizzes.status, 'processing'))
    await transaction.update(usage).set({ status: 'cancelled' }).where(eq(usage.status, 'reserved'))
    await transaction.update(usage).set({ status: 'failed' }).where(eq(usage.status, 'running'))
  })
}
