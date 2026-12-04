import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { readEnvironment } from '../config/env.js'
import { openServices } from '../config/services.js'
import { notes } from '../db/schema.js'
import { listUserNotes } from '../repositories/note-repository.js'

const env = readEnvironment()
const { database, storage } = openServices(env)
const baseUrl = 'http://127.0.0.1:' + env.PORT
const deadline = () => AbortSignal.timeout(15_000)

try {
  const health = await fetch(baseUrl + '/api/health/ready', { signal: deadline() })
  assert.equal(health.status, 200, 'The running Express API must pass both Neon readiness checks.')
  const report: unknown = await health.json()
  assert.deepEqual(report, {
    code: 200, status: 'success', data: { postgres: 'ready', objectStorage: 'ready' },
  })
  console.log('Express readiness: HTTP 200, Postgres ready, Object Storage ready')

  const protectedRoute = await fetch(baseUrl + '/api/notes/v1/get-notes', { signal: deadline() })
  assert.equal(protectedRoute.status, 401)
  console.log('Notes endpoint: HTTP 401 without a bearer token')

  const userId = 'smoke_' + randomUUID()
  const noteId = randomUUID()
  await database.db.transaction(async (transaction) => {
    await transaction.insert(notes).values({ id: noteId, userId, pageCount: 1 })
    const found = await listUserNotes(transaction, userId)
    assert.equal(found.length, 1)
    assert.equal(found[0]?.id, noteId)
    assert.deepEqual(await listUserNotes(transaction, userId + '_other'), [])
    const removed = await transaction.delete(notes).where(eq(notes.id, noteId)).returning({ id: notes.id })
    assert.equal(removed[0]?.id, noteId)
  })
  assert.deepEqual(await listUserNotes(database.db, userId), [])
  console.log('Postgres: inserted, read with owner scoping, deleted, and confirmed the smoke note is gone')

  const objectKey = 'smoke/' + randomUUID() + '.txt'
  const bytes = Buffer.from('Notes to Questions storage smoke test')
  try {
    await storage.putObject(objectKey, bytes, 'text/plain')
    assert.deepEqual(Buffer.from(await storage.readObject(objectKey)), bytes)
  } finally {
    await storage.deleteObject(objectKey)
  }
  assert.equal(await storage.objectExists(objectKey), false)
  console.log('Object Storage: uploaded, downloaded matching bytes, deleted, and confirmed the object is gone')
} finally {
  storage.close()
  await database.close()
}
