import { desc, eq } from 'drizzle-orm'
import type { Database } from '../db/client.js'
import { notes } from '../db/schema.js'

export async function listUserNotes(database: Pick<Database, 'select'>, userId: string) {
  return database.select({
    id: notes.id,
    status: notes.status,
    pageCount: notes.pageCount,
    createdAt: notes.createdAt,
    updatedAt: notes.updatedAt,
  }).from(notes).where(eq(notes.userId, userId)).orderBy(desc(notes.createdAt))
}
