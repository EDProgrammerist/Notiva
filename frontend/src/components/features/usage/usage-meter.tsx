import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useResource } from '@/hooks/use-resource'
import { studyDate } from '@/lib/format'
import type { Usage } from '@/types/study'

export function UsageMeter({ load }: { load: (signal: AbortSignal) => Promise<Usage> }) {
  const { resource, retry } = useResource(load)
  return (
    <Card role="region" aria-labelledby="ai-allowance" className="gap-0 bg-muted/45 py-3 shadow-none">
      <CardContent className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 sm:px-5">
        <h2 id="ai-allowance" className="dashboard-allowance-title">Daily AI allowance</h2>
        {resource.state === 'loading' && <p className="text-sm text-muted-foreground" role="status">Checking allowance…</p>}
        {resource.state === 'failed' && (
          <div className="flex flex-wrap items-center gap-2 text-sm" role="alert">
            <p className="text-destructive">{resource.message}</p>
            <Button size="sm" variant="ghost" type="button" onClick={retry}>Retry</Button>
          </div>
        )}
        {resource.state === 'ready' && <AllowanceSummary usage={resource.value} />}
      </CardContent>
    </Card>
  )
}

function AllowanceSummary({ usage: { used, remaining, limit, resetsAt } }: { usage: Usage }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
      <p className="font-medium tabular-nums">
        {remaining === null ? 'No daily app limit' : `${remaining}${limit === null ? '' : ` of ${limit}`} AI calls left`}
      </p>
      <p className="text-muted-foreground">
        {remaining === null
          ? `${used} ${used === 1 ? 'call' : 'calls'} used today. Gemini’s quota still applies.`
          : <>Resets <time dateTime={resetsAt}>{studyDate(resetsAt)}</time></>}
      </p>
    </div>
  )
}
