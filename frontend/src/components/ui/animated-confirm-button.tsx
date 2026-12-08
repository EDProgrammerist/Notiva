import { useRef, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

export function AnimatedConfirmButton({ children, busy, onConfirm }: {
  children: ReactNode
  busy: boolean
  onConfirm: (animationFinished: Promise<void>) => Promise<void>
}) {
  const fill = useRef<HTMLSpanElement>(null)
  const confirming = useRef(false)

  async function confirm() {
    if (busy || confirming.current) return
    confirming.current = true
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const animation = reduceMotion ? undefined : fill.current?.animate?.(
      [{ transform: 'translateX(-100%)' }, { transform: 'translateX(0)' }],
      { duration: 280, easing: 'cubic-bezier(0.18, 0.75, 0.2, 1)', fill: 'forwards' },
    )
    const animationFinished = animation?.finished.then(() => undefined, () => undefined) ?? Promise.resolve()

    try {
      await onConfirm(animationFinished)
    } finally {
      animation?.cancel()
      confirming.current = false
    }
  }

  return (
    <Button type="button" variant="destructive" aria-disabled={busy} aria-busy={busy}
      className="relative isolate min-h-11 overflow-hidden bg-[var(--destructive-confirm)] text-white hover:bg-[var(--destructive-confirm)] hover:brightness-95 dark:bg-[var(--destructive-confirm)] motion-reduce:transition-none"
      onClick={() => void confirm()}>
      <span ref={fill} aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 flex w-[calc(100%+0.5rem)] [transform:translateX(-100%)]">
        <span className="flex-1 bg-[var(--destructive-confirm-fill)]" />
        {/* The leading wave comes from React Bits' HoldButton. */}
        <svg viewBox="0 0 20 200" preserveAspectRatio="none" className="size-full max-w-2 shrink-0 fill-[var(--destructive-confirm-fill)]">
          <path d="M0 0H10C18 8 18 25.3 10 33.3S2 58.7 10 66.7S18 92 10 100S2 125.3 10 133.3S18 158.7 10 166.7S2 192 10 200H0Z" />
        </svg>
      </span>
      <span className="relative">{children}</span>
    </Button>
  )
}
