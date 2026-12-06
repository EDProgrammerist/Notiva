import { Info, Zap } from 'lucide-react'
import { ErrorMessage, LoadingState } from '@/components/common/feedback'
import { DashboardCardHeading } from '@/components/features/dashboard/card-heading'
import { Card, CardContent } from '@/components/ui/card'
import { Progress, ProgressLabel } from '@/components/ui/progress'
import { useResource } from '@/hooks/use-resource'
import { studyDate } from '@/lib/format'
import type { Usage } from '@/types/study'

export function UsageMeter({ load }: { load: (signal: AbortSignal) => Promise<Usage> }) {
  const { resource, retry } = useResource(load)
  return (
    <Card role="region" aria-labelledby="ai-allowance" className="min-w-0 gap-7 shadow-xs lg:min-h-[240px]">
      <DashboardCardHeading id="ai-allowance" title="AI Allowance" icon={Zap}
        description="Daily usage for quiz generation and other AI features." />
      <CardContent className="px-5 sm:px-6">
        {resource.state === 'loading' && <LoadingState>Checking allowance…</LoadingState>}
        {resource.state === 'failed' && <ErrorMessage message={resource.message} retry={retry} />}
        {resource.state === 'ready' && <AllowanceSummary usage={resource.value} />}
      </CardContent>
    </Card>
  )
}

function AllowanceSummary({ usage: { used, remaining, limit, resetsAt } }: { usage: Usage }) {
  return (
    <div className="grid gap-4 text-sm tabular-nums">
      {limit === null ? (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-base font-semibold">{used} {used === 1 ? 'call' : 'calls'} used today</p>
          <p className="text-muted-foreground">{remaining === null ? 'No daily app limit' : `${remaining} calls available`}</p>
        </div>
      ) : (
        <Progress value={Math.min(used, limit)} max={limit} className="gap-y-3 [&_[data-slot=progress-track]]:h-3.5 [&_[data-slot=progress-track]]:bg-dashboard-progress-track">
          <ProgressLabel className="text-base font-semibold">{used} of {limit} calls used today</ProgressLabel>
          <span className="text-right text-muted-foreground">{limit} daily limit</span>
        </Progress>
      )}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 text-xs text-muted-foreground sm:text-sm">
        <p className="flex items-center gap-2"><Info className="size-4 shrink-0" aria-hidden="true" />Gemini’s quota still applies.</p>
        {remaining !== null && <p>Resets <time dateTime={resetsAt}>{studyDate(resetsAt)}</time></p>}
      </div>
    </div>
  )
}
