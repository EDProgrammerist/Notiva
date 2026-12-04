import { Link } from 'react-router'
import { ErrorMessage, LoadingState } from '@/components/common/feedback'
import { QuizHistoryList } from '@/components/features/history/history'
import { UsageMeter } from '@/components/features/usage/usage-meter'
import { Button } from '@/components/ui/button'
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

  return (
    <div className="study-stack study-dashboard">
      <div className="study-heading">
        <h1>Study dashboard</h1>
        <Button asChild><Link to="/notes/new">Upload notes</Link></Button>
      </div>
      <UsageMeter load={api.usage} />
      <section className="study-panel study-stack" aria-labelledby="saved-notes">
        <h2 id="saved-notes">Your notes</h2>
        {notes.resource.state === 'loading' && <LoadingState>Loading notes…</LoadingState>}
        {notes.resource.state === 'failed' && <ErrorMessage message={notes.resource.message} retry={notes.retry} />}
        {notes.resource.state === 'ready' && (notes.resource.value.length ? (
          <ul className="study-list">
            {notes.resource.value.map((note) => (
              <li className="study-row" key={note.id}>
                <Link to={'/notes/' + note.id}>Notes from {studyDate(note.createdAt)}</Link>
                <span className="study-muted">{note.pageCount} {note.pageCount === 1 ? 'page' : 'pages'} · {note.status}</span>
              </li>
            ))}
          </ul>
        ) : <p className="study-muted">Upload your first set of notes to get started.</p>)}
      </section>
      <section className="study-panel study-stack" aria-labelledby="saved-quizzes">
        <h2 id="saved-quizzes">Quiz history</h2>
        {quizzes.resource.state === 'loading' && <LoadingState>Loading quizzes…</LoadingState>}
        {quizzes.resource.state === 'failed' && <ErrorMessage message={quizzes.resource.message} retry={quizzes.retry} />}
        {quizzes.resource.state === 'ready' && (
          <QuizHistoryList quizzes={quizzes.resource.value} remove={api.quizzes.remove} refresh={quizzes.retry} />
        )}
      </section>
    </div>
  )
}
