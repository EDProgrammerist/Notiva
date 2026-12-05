import { Progress as ProgressPrimitive } from 'radix-ui'
import { createContext, useContext, useId, type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const ProgressContext = createContext({ labelId: '', percent: null as number | null })

function Progress({
  className,
  value,
  children,
  max,
  ...props
}: ComponentProps<typeof ProgressPrimitive.Root>) {
  const labelId = useId()
  const percent = value == null ? null : Math.round((value / (max ?? 100)) * 100)

  return (
    <ProgressContext.Provider value={{ labelId, percent }}>
      <div data-slot="progress" className={cn('grid w-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2', className)}>
        {children}
        <ProgressPrimitive.Root data-slot="progress-track" value={value} max={max}
          aria-labelledby={children ? labelId : undefined}
          className="relative col-span-full h-1.5 w-full overflow-hidden rounded-full bg-primary/15" {...props}
        >
          <ProgressPrimitive.Indicator data-slot="progress-indicator"
            className={cn('h-full bg-primary motion-safe:transition-transform motion-safe:duration-200',
              percent === null ? 'w-1/3 motion-safe:animate-[study-progress_1.5s_ease-in-out_infinite]' : 'w-full')}
            style={percent === null ? undefined : { transform: `translateX(-${100 - percent}%)` }}
          />
        </ProgressPrimitive.Root>
      </div>
    </ProgressContext.Provider>
  )
}

function ProgressLabel({ className, ...props }: ComponentProps<'span'>) {
  const { labelId } = useContext(ProgressContext)
  return <span id={labelId} data-slot="progress-label" className={cn('text-sm font-medium text-foreground', className)} {...props} />
}

function ProgressValue() {
  const { percent } = useContext(ProgressContext)
  if (percent === null) return null
  return <span data-slot="progress-value" aria-hidden="true" className="text-xs text-muted-foreground tabular-nums">{percent}%</span>
}

export { Progress, ProgressLabel, ProgressValue }
