import { Check, Flame } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { DashboardCardHeading } from './card-heading'

interface StudyStreak {
  days: number
  week: readonly { day: string; completed: boolean }[]
}

// TODO: wire to API
const studyStreakPlaceholder: StudyStreak = {
  days: 5,
  week: [
    { day: 'Monday', completed: true },
    { day: 'Tuesday', completed: true },
    { day: 'Wednesday', completed: true },
    { day: 'Thursday', completed: true },
    { day: 'Friday', completed: true },
    { day: 'Saturday', completed: false },
    { day: 'Sunday', completed: false },
  ],
}

export function StudyStreakCard() {
  const { days, week } = studyStreakPlaceholder

  return (
    <Card role="region" aria-labelledby="study-streak" className="min-w-0 gap-7 shadow-xs lg:min-h-[240px]">
      <DashboardCardHeading id="study-streak" title="Study Streak" icon={Flame}
        description="Keep studying regularly to build your streak."
        action={<Badge variant="outline" className="text-muted-foreground">Preview</Badge>} />
      <CardContent className="flex flex-col gap-4 px-5 sm:px-6 xl:flex-row xl:items-center xl:gap-5">
        <div className="shrink-0 xl:w-[29%] xl:border-r xl:border-border">
          <p className="font-display text-4xl leading-tight font-bold tracking-tight text-dashboard-streak-number tabular-nums 2xl:text-[2.625rem] 2xl:leading-[2.8125rem]">{days} days</p>
          <p className="mt-1 text-sm text-muted-foreground">Current streak</p>
        </div>
        <ul aria-label="Study activity this week" className="grid w-full grid-cols-7 gap-1.5">
          {week.map(({ day, completed }) => (
            <li key={day} className="flex min-w-0 flex-col items-center gap-2.5">
              <span className="sr-only">{day} {completed ? 'complete' : 'incomplete'}</span>
              <span className="text-sm font-medium text-muted-foreground 2xl:text-base 2xl:leading-5" aria-hidden="true">{day[0]}</span>
              <span aria-hidden="true" className={cn('grid size-8 shrink-0 place-items-center rounded-full border sm:size-9',
                completed ? 'border-transparent bg-dashboard-streak-fill text-dashboard-streak-check' : 'border-dashboard-streak-outline')}>
                {completed && <Check className="size-4" strokeWidth={2.25} />}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
