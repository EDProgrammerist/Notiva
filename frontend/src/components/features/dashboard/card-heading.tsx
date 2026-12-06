import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { CardHeader } from '@/components/ui/card'

export function DashboardCardHeading({ id, title, description, icon: Icon, action }: {
  id: string
  title: string
  description: string
  icon: LucideIcon
  action?: ReactNode
}) {
  return (
    <CardHeader className="grid grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[auto_auto] items-center gap-x-3 gap-y-0 px-5 sm:gap-x-4 sm:px-6">
      <span className="row-span-2 grid size-12 place-items-center rounded-xl bg-dashboard-icon-tile text-dashboard-icon sm:size-14" aria-hidden="true">
        <Icon className="size-7" strokeWidth={1.9} />
      </span>
      <h2 id={id} tabIndex={-1} className="col-start-2 row-start-1 self-end rounded-sm text-xl leading-snug font-bold tracking-tight sm:text-2xl 2xl:text-[1.625rem] 2xl:leading-[2.0625rem]">{title}</h2>
      {action && <div className="col-start-3 row-span-2 row-start-1">{action}</div>}
      <p className={`col-start-2 row-start-2 mt-0.5 self-start text-sm leading-snug text-muted-foreground sm:text-[0.9375rem] 2xl:text-base 2xl:leading-[1.2890625rem] ${action ? 'col-end-3' : 'col-end-4'}`}>{description}</p>
    </CardHeader>
  )
}
