import { and, desc, eq } from 'drizzle-orm'
import type { Database, Transaction } from '../db/client.js'
import { notes } from '../db/schema.js'

export const noteFields = {
  id: notes.id, status: notes.status, transcript: notes.transcript, pageCount: notes.pageCount,
  errorMessage: notes.errorMessage, createdAt: notes.createdAt, updatedAt: notes.updatedAt,
}

export const ownedNote = (userId: string, noteId: string) => and(eq(notes.userId, userId), eq(notes.id, noteId))

export async function listUserNotes(database: Pick<Database, 'select'>, userId: string) {
  return database.select({
    id: notes.id,
    status: notes.status,
    pageCount: notes.pageCount,
    createdAt: notes.createdAt,
    updatedAt: notes.updatedAt,
  }).from(notes).where(eq(notes.userId, userId)).orderBy(desc(notes.createdAt))
}

export async function findNote(database: Pick<Database, 'select'>, userId: string, noteId: string) {
  const [row] = await database.select(noteFields).from(notes).where(ownedNote(userId, noteId))
  return row
}

export async function findNoteRequest(database: Pick<Database, 'select'>, userId: string, requestId: string) {
  const [row] = await database.select(noteFields).from(notes)
    .where(and(eq(notes.userId, userId), eq(notes.requestId, requestId)))
  return row
}

export async function createNote(transaction: Transaction, input: { userId: string; requestId: string; pageCount: number }) {
  const [row] = await transaction.insert(notes).values(input)
    .onConflictDoNothing({ target: [notes.userId, notes.requestId] }).returning(noteFields)
  return row
}

export async function lockNote(database: Pick<Database, 'select'>, userId: string, noteId: string) {
  const [row] = await database.select(noteFields).from(notes).where(ownedNote(userId, noteId)).for('key share')
  return row
}

export async function updateJobNote(database: Pick<Database, 'update'>, userId: string, noteId: string, outcome:
  { status: 'ready'; transcript: string } | { status: 'failed'; errorMessage: string },
) {
  await database.update(notes).set({ ...outcome, updatedAt: new Date() })
    .where(and(ownedNote(userId, noteId), eq(notes.status, 'processing')))
}

export async function editReadyNote(database: Pick<Database, 'update'>, userId: string, noteId: string, transcript: string) {
  const [row] = await database.update(notes).set({ transcript, updatedAt: new Date() })
    .where(and(ownedNote(userId, noteId), eq(notes.status, 'ready'))).returning(noteFields)
  return row
}

export async function deleteNote(database: Pick<Database, 'delete'>, userId: string, noteId: string) {
  const [row] = await database.delete(notes).where(ownedNote(userId, noteId)).returning({ id: notes.id })
  return row
}
