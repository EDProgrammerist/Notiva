import { useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { requestMessage } from '@/lib/axios'
import { studyDate } from '@/lib/format'
import type { QuizHistory } from '@/types/study'

interface HistoryProps {
  quizzes: QuizHistory[]
  remove: (id: string) => Promise<void>
  refresh: () => void
}

export function QuizHistoryList({ quizzes, remove, refresh }: HistoryProps) {
  if (!quizzes.length) return <p className="py-2 text-sm text-muted-foreground">Your scores and past attempts will appear after you take a quiz.</p>

  return (
    <ul className="divide-y divide-border">
      {quizzes.map((quiz) => (
        <li className="grid gap-2 py-3 first:pt-1 last:pb-0" key={quiz.id}>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="min-w-0">
              <Link className="dashboard-record-link" to={'/quiz/' + quiz.id}>
                Quiz from <time dateTime={quiz.createdAt}>{studyDate(quiz.createdAt)}</time>
              </Link>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {quiz.status === 'ready' ? `${quiz.questionCount} questions` : quiz.status === 'processing' ? 'Generating questions…' : 'Generation failed'}
              </p>
            </div>
            <QuizDeleteAction quiz={quiz} remove={remove} refresh={refresh} />
          </div>
          {quiz.attempts.length > 0 && <PastAttempts quiz={quiz} />}
          {quiz.status === 'ready' && !quiz.attempts.length && <p className="pb-1 text-xs text-muted-foreground">No attempts yet.</p>}
        </li>
      ))}
    </ul>
  )
}

function PastAttempts({ quiz }: { quiz: QuizHistory }) {
  const latest = quiz.attempts[0]

  return (
    <details className="group/attempts rounded-lg bg-muted/45">
      <summary className="dashboard-disclosure flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2 text-sm hover:bg-muted">
        <span className="font-medium">Past attempts <span className="font-normal text-muted-foreground">({quiz.attempts.length})</span></span>
        <span className="ml-auto flex items-center gap-3 pr-1">
          <span className="text-xs text-muted-foreground tabular-nums group-open/attempts:hidden">Latest {latest.score} of {latest.total}</span>
          <span aria-hidden="true" className="size-2 shrink-0 rotate-45 border-r-2 border-b-2 border-muted-foreground group-open/attempts:rotate-[225deg]" />
        </span>
      </summary>
      <ul className="divide-y divide-border px-3 pb-1">
        {quiz.attempts.map((attempt) => (
          <li key={attempt.id}>
            <Link className="dashboard-attempt-link flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md py-2 text-sm"
              to={'/quiz/' + quiz.id + '/results?attempt=' + attempt.id}>
              <span className="font-semibold tabular-nums">{attempt.score} of {attempt.total}</span>
              <time dateTime={attempt.createdAt} className="text-xs text-muted-foreground">{studyDate(attempt.createdAt)}</time>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  )
}

function QuizDeleteAction({ quiz, remove, refresh }: Pick<HistoryProps, 'remove' | 'refresh'> & { quiz: QuizHistory }) {
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const deleted = useRef(false)

  async function deleteQuiz() {
    if (deleting) return
    setDeleting(true)
    setError('')
    try {
      await remove(quiz.id)
      deleted.current = true
      setOpen(false)
    } catch (failure) {
      setError(requestMessage(failure))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => {
      if (deleting) return
      if (next) setError('')
      setOpen(next)
    }}>
      <AlertDialogTrigger asChild>
        <Button type="button" size="sm" variant="ghost"
          className="min-h-9 bg-transparent text-[#B42318] hover:bg-[#FEF3F2] hover:text-[#B42318] focus-visible:bg-[#FEF3F2] focus-visible:ring-2 focus-visible:ring-[#B42318]"
          aria-label={'Delete quiz from ' + studyDate(quiz.createdAt)}>
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent onCloseAutoFocus={(event) => {
        if (!deleted.current) return
        event.preventDefault()
        refresh()
      }}>
        <AlertDialogHeader className="place-items-start text-left">
          <AlertDialogTitle>Delete quiz?</AlertDialogTitle>
          <AlertDialogDescription>This permanently deletes the quiz and its past attempts.</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p className="rounded-md bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]" role="alert">{error}</p>}
        <AlertDialogFooter className="flex-col">
          <AlertDialogCancel disabled={deleting} className="min-h-11 focus-visible:ring-0">Cancel</AlertDialogCancel>
          <Button type="button" variant="destructive" className="min-h-11 focus-visible:ring-0" aria-disabled={deleting} aria-busy={deleting}
            onClick={() => void deleteQuiz()}>
            {deleting ? 'Deleting…' : 'Delete quiz'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
