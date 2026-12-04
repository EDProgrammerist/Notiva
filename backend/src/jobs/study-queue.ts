import { ApiError } from '../lib/api-error.js'

type Job = () => Promise<void>

export function createStudyQueue() {
  const pending: Job[] = []
  let occupied = 0
  let running = false

  async function drain() {
    if (running) return
    running = true
    for (let job = pending.shift(); job; job = pending.shift()) {
      try {
        await job()
      } catch (error) {
        console.error({ operation: 'persist study job outcome', errorType: error instanceof Error ? error.name : 'UnknownError' })
      } finally {
        occupied -= 1
      }
    }
    running = false
  }

  return async function schedule<T>(prepare: () => Promise<{ value: T; job?: Job }>): Promise<T> {
    if (occupied >= 5) throw new ApiError(429, 'The study queue is full. Try again shortly.')
    occupied += 1
    let queued = false
    try {
      const { value, job } = await prepare()
      if (job) {
        pending.push(job)
        queued = true
        void drain()
      }
      return value
    } finally {
      if (!queued) occupied -= 1
    }
  }
}
