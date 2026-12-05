import { Progress, ProgressLabel, ProgressValue } from '@/components/ui/progress'

const labels = {
  uploading: 'Uploading notes',
  processing: 'Processing pages',
  ready: 'Ready',
}

type NoteProgressProps = {
  stage: keyof typeof labels | null
  uploadPercent?: number | null
}

export function NoteProgress({ stage, uploadPercent }: NoteProgressProps) {
  const label = stage ? labels[stage] : ''
  const value = stage === 'ready' ? 100 : stage === 'uploading' ? uploadPercent ?? null : null

  return (
    <>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{label}</span>
      {stage && (
        <Progress value={value}>
          <ProgressLabel>{label}</ProgressLabel>
          <ProgressValue />
        </Progress>
      )}
    </>
  )
}
