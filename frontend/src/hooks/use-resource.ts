import { useEffect, useState } from 'react'
import { requestMessage } from '@/lib/axios'

type Resource<T> = { state: 'loading' } | { state: 'ready'; value: T } | { state: 'failed'; message: string }

export function useResource<T>(load: (signal: AbortSignal) => Promise<T>, pollWhile?: (value: T) => boolean) {
  const [resource, setResource] = useState<Resource<T>>({ state: 'loading' })
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined

    async function refresh() {
      try {
        const value = await load(controller.signal)
        if (controller.signal.aborted) return
        setResource({ state: 'ready', value })
        if (pollWhile?.(value)) timer = setTimeout(refresh, 2_000)
      } catch (error) {
        if (!controller.signal.aborted) setResource({ state: 'failed', message: requestMessage(error) })
      }
    }
    void refresh()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [load, pollWhile, revision])

  function retry() {
    setResource({ state: 'loading' })
    setRevision((previous) => previous + 1)
  }

  return { resource, retry }
}
