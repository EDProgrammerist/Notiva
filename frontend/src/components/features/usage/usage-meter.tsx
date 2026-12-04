import { ErrorMessage, LoadingState } from '@/components/common/feedback'
import { useResource } from '@/hooks/use-resource'
import { studyDate } from '@/lib/format'
import type { Usage } from '@/types/study'

export function UsageMeter({ load }: { load: (signal: AbortSignal) => Promise<Usage> }) {
  const { resource, retry } = useResource(load)
  if (resource.state === 'failed') return <ErrorMessage message={resource.message} retry={retry} />
  if (resource.state === 'loading') return <LoadingState>Checking today’s AI allowance…</LoadingState>

  const { remaining, limit, resetsAt } = resource.value
  return (
    <div className="study-panel study-stack">
      <h2>Daily AI allowance</h2>
      <p>{remaining} of {limit} calls available</p>
      <p className="study-muted">Uploads, quiz generation, and retries use this allowance. Resets {studyDate(resetsAt)}.</p>
    </div>
  )
}
