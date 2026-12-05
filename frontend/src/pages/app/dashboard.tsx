import { useRef } from 'react'
import { Link } from 'react-router'
import { ErrorMessage, LoadingState } from '@/components/common/feedback'
import { QuizHistoryList } from '@/components/features/history/history'
import { NoteProgress } from '@/components/features/notes/note-progress'
import { UsageMeter } from '@/components/features/usage/usage-meter'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { useResource } from '@/hooks/use-resource'
import { useStudyApi } from '@/lib/auth-token'
import { studyDate } from '@/lib/format'
import type { NoteSummary, QuizHistory } from '@/types/study'

const notesPending = (notes: NoteSummary[]) => notes.some((note) => note.status === 'processing')
const quizzesPending = (quizzes: QuizHistory[]) => quizzes.some((quiz) => quiz.status === 'processing')

export function DashboardPage() {
  const api = useStudyApi()
  const notes = useResource(api.notes.list, notesPending)
  const quizzes = useResource(api.quizzes.list, quizzesPending)
  const historyHeading = useRef<HTMLHeadingElement>(null)

  function refreshHistory() {
    quizzes.retry()
    historyHeading.current?.focus()
  }

  return (
    <div className="study-dashboard grid gap-5 sm:gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1>Study dashboard</h1>
        <Button asChild size="lg" className="min-h-11"><Link to="/notes/new">Upload notes</Link></Button>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-5">
        <Card role="region" aria-labelledby="saved-notes" className="min-w-0 gap-3 py-4 shadow-none sm:py-5">
          <CardHeader className="px-4 sm:px-5"><h2 id="saved-notes">Your notes</h2></CardHeader>
          <CardContent className="px-4 sm:px-5">
            {notes.resource.state === 'loading' && <LoadingState>Loading notes…</LoadingState>}
            {notes.resource.state === 'failed' && <ErrorMessage message={notes.resource.message} retry={notes.retry} />}
            {notes.resource.state === 'ready' && (notes.resource.value.length ? (
              <ul className="divide-y divide-border">
                {notes.resource.value.map((note) => <NoteRow key={note.id} note={note} />)}
              </ul>
            ) : <p className="py-2 text-sm text-muted-foreground">Upload photos of your notes to create your first quiz.</p>)}
          </CardContent>
        </Card>
        <Card role="region" aria-labelledby="saved-quizzes" className="min-w-0 gap-3 py-4 shadow-none sm:py-5">
          <CardHeader className="px-4 sm:px-5"><h2 id="saved-quizzes" ref={historyHeading} tabIndex={-1}>Quiz history</h2></CardHeader>
          <CardContent className="px-4 sm:px-5">
            {quizzes.resource.state === 'loading' && <LoadingState>Loading quizzes…</LoadingState>}
            {quizzes.resource.state === 'failed' && <ErrorMessage message={quizzes.resource.message} retry={quizzes.retry} />}
            {quizzes.resource.state === 'ready' && (
              <QuizHistoryList quizzes={quizzes.resource.value} remove={api.quizzes.remove} refresh={refreshHistory} />
            )}
          </CardContent>
        </Card>
      </div>
      <UsageMeter load={api.usage} />
    </div>
  )
}

function NoteRow({ note }: { note: NoteSummary }) {
  const notePath = '/notes/' + note.id
  const date = studyDate(note.createdAt)

  return (
    <li className="grid gap-2 py-3 first:pt-1 last:pb-0">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <Link className="dashboard-record-link" to={notePath}>Notes from <time dateTime={note.createdAt}>{date}</time></Link>
          <p className="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
            {note.pageCount} {note.pageCount === 1 ? 'page' : 'pages'}{note.status === 'ready' && ' · Ready'}
          </p>
        </div>
        {note.status === 'ready' ? (
          <Button asChild variant="outline" size="sm" className="min-h-9">
            <Link to={notePath + '#generate-quiz'} aria-label={'Generate quiz from notes uploaded ' + date}>Generate quiz</Link>
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm" className="min-h-9 disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100" disabled>Generate quiz</Button>
        )}
      </div>
      {note.status === 'processing' && <div className="pt-1"><NoteProgress stage="processing" /></div>}
      {note.status === 'failed' && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-destructive">
          <p>Couldn’t process these pages.</p>
          <Button asChild variant="ghost" size="sm" className="min-h-9"><Link to="/notes/new">Retry upload</Link></Button>
        </div>
      )}
    </li>
  )
}
