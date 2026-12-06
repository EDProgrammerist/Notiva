import { createApp } from './app.js'
import { readEnvironment } from './config/env.js'
import { openServices } from './config/services.js'
import { requireStudyRls, StudyRlsError } from './db/client.js'
import { recoverStudyJobs } from './jobs/recover-study-jobs.js'

const env = readEnvironment()
const { database, storage } = openServices(env)
try {
  await requireStudyRls(database.db)
  await recoverStudyJobs(database.db)
} catch (error) {
  console.error({
    operation: 'initialize study database',
    errorType: error instanceof Error ? error.name : 'UnknownError',
    message: error instanceof StudyRlsError ? error.message : undefined,
  })
  storage.close()
  await database.close()
  process.exit(1)
}
const app = createApp(database.db, storage, env)

const server = app.listen(env.PORT, () => {
  console.log('Notiva API listening on port ' + env.PORT)
})

server.on('error', (error: NodeJS.ErrnoException) => {
  console.error({ operation: 'listen', code: error.code })
  process.exitCode = 1
  storage.close()
  void database.close()
})

function shutdown() {
  server.close(() => {
    storage.close()
    void database.close().catch((error: unknown) => {
      console.error({ operation: 'close database', errorType: error instanceof Error ? error.name : 'UnknownError' })
      process.exitCode = 1
    })
  })
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
