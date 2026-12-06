import { ChevronRight, ClipboardCheck } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { requestMessage } from '@/lib/axios'
import { studyDate } from '@/lib/format'
import type { QuizHistory } from '@/types/study'

interface HistoryProps {
  quizzes: QuizHistory[]
  remove: (id: string) => Promise<void>
  refresh: () => void
}

function quizStatusLabel({ status, questionCount }: Pick<QuizHistory, 'status' | 'questionCount'>) {
  if (status === 'ready') return `${questionCount} questions`
  return status === 'processing' ? 'Generating questions…' : 'Generation failed'
}

export function RecentQuizList({ quizzes, latestId }: { quizzes: QuizHistory[]; latestId?: string }) {
  return (
    <ul className="divide-y divide-border">
      {quizzes.map((quiz) => {
        const attempt = quiz.attempts[0]

        return (
          <li key={quiz.id}>
            <Link to={'/quiz/' + quiz.id}
              className="grid min-h-[70px] min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg px-1 py-2 transition-colors hover:bg-muted/70 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]">
              <span className="row-span-2 grid size-11 self-start place-items-center rounded-xl bg-muted text-muted-foreground sm:row-span-1 sm:size-[52px] sm:self-center" aria-hidden="true">
                <ClipboardCheck className="size-5" />
              </span>
              <div className="col-start-2 row-start-1 min-w-0">
                <p className="text-sm leading-snug font-semibold lg:text-base 2xl:text-lg 2xl:leading-[1.375rem]">Quiz from <time dateTime={quiz.createdAt}>{studyDate(quiz.createdAt)}</time></p>
                <p className="mt-0.5 text-xs leading-snug text-muted-foreground sm:text-sm 2xl:text-base 2xl:leading-[1.203125rem]">
                  {quizStatusLabel(quiz)}
                  {quiz.id === latestId && ' · Latest'}
                </p>
              </div>
              {attempt && (
                <Badge variant="outline" className="col-start-2 row-start-2 border-transparent bg-success px-3 py-1 text-success-foreground tabular-nums sm:col-start-3 sm:row-start-1 lg:text-sm 2xl:text-base 2xl:leading-5">
                  {attempt.score} / {attempt.total} ({Math.round(100 * attempt.score / attempt.total)}%)
                </Badge>
              )}
              <ChevronRight className="col-start-3 row-span-2 row-start-1 size-4 text-muted-foreground sm:col-start-4 sm:row-span-1" aria-hidden="true" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function QuizHistoryList({ quizzes, remove, refresh }: HistoryProps) {
  if (!quizzes.length) return <p className="py-2 text-sm text-muted-foreground">Your scores and past attempts will appear after you take a quiz.</p>

  return (
    <ul className="divide-y divide-border">
      {quizzes.map((quiz) => (
        <li className="grid gap-2 py-3 first:pt-1 last:pb-0" key={quiz.id}>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="min-w-0">
              <Link className="rounded-sm text-sm font-semibold underline-offset-4 hover:underline" to={'/quiz/' + quiz.id}>
                Quiz from <time dateTime={quiz.createdAt}>{studyDate(quiz.createdAt)}</time>
              </Link>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {quizStatusLabel(quiz)}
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
            <Link className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md py-2 text-sm hover:bg-muted hover:underline"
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
          className="min-h-9 bg-transparent text-destructive hover:bg-destructive/10 hover:text-destructive focus-visible:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-destructive"
          aria-label={'Delete quiz from ' + studyDate(quiz.createdAt)}>
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="dashboard-theme text-foreground" onCloseAutoFocus={(event) => {
        if (!deleted.current) return
        event.preventDefault()
        refresh()
      }}>
        <AlertDialogHeader className="place-items-start text-left">
          <AlertDialogTitle>Delete quiz?</AlertDialogTitle>
          <AlertDialogDescription>This permanently deletes the quiz and its past attempts.</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
        <AlertDialogFooter className="flex-col">
          <AlertDialogCancel disabled={deleting} className="min-h-11">Cancel</AlertDialogCancel>
          <Button type="button" variant="destructive" className="min-h-11 bg-destructive text-destructive-foreground dark:bg-destructive" aria-disabled={deleting} aria-busy={deleting}
            onClick={() => void deleteQuiz()}>
            {deleting ? 'Deleting…' : 'Delete quiz'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
