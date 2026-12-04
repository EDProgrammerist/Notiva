import { createApp } from './app.js'
import { readEnvironment } from './config/env.js'
import { openServices } from './config/services.js'

const env = readEnvironment()
const { database, storage } = openServices(env)
const app = createApp(database.db, storage, env)

const server = app.listen(env.PORT, () => {
  console.log('Notes to Questions API listening on port ' + env.PORT)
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
