import { ArrowRight, ClipboardCheck, FileText, Sparkles, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { ErrorMessage, LoadingState } from '@/components/common/feedback'
import { DashboardCardHeading } from '@/components/features/dashboard/card-heading'
import { DashboardShell } from '@/components/features/dashboard/shell'
import { StudyStreakCard } from '@/components/features/dashboard/streak'
import { QuizHistoryList, RecentQuizList } from '@/components/features/history/history'
import { DeleteNoteAction } from '@/components/features/notes/delete-note-action'
import { NoteProgress } from '@/components/features/notes/note-progress'
import { UsageMeter } from '@/components/features/usage/usage-meter'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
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
  const [search, setSearch] = useState('')
  const query = search.trim().toLocaleLowerCase()
  const savedNotes = notes.resource.state === 'ready' ? notes.resource.value : []
  const savedQuizzes = quizzes.resource.state === 'ready' ? quizzes.resource.value : []
  const visibleNotes = savedNotes.filter((note) =>
    `Notes from ${studyDate(note.createdAt)} ${note.status}`.toLocaleLowerCase().includes(query))
  const recentQuizzes = savedQuizzes.filter((quiz) =>
    `Quiz from ${studyDate(quiz.createdAt)} ${quiz.types.join(' ').replaceAll('_', ' ')}`.toLocaleLowerCase().includes(query)).slice(0, 3)

  function refreshHistory() {
    quizzes.retry()
    historyHeading.current?.focus()
  }

  function refreshAfterNoteDeletion() {
    notes.retry()
    quizzes.retry()
    document.getElementById('saved-notes')?.focus()
  }

  return (
    <DashboardShell search={search} onSearch={setSearch}>
      <header className="flex flex-wrap items-center justify-between gap-4 lg:flex-nowrap">
        <div className="min-w-0">
          <h1 className="text-3xl leading-tight font-bold tracking-[-0.035em] sm:text-4xl lg:text-[2.75rem] 2xl:text-[2.875rem] 2xl:leading-[3.4375rem] 2xl:font-[750] 2xl:tracking-[-0.024em]">Study Dashboard</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground sm:text-base lg:text-lg">
            Turn your notes into quizzes, track your progress, and stay consistent with your studies.
          </p>
        </div>
        <Button asChild size="lg" className="min-h-11 rounded-xl px-5 lg:min-h-14 lg:min-w-[184px] lg:px-7 lg:text-base 2xl:text-lg 2xl:leading-6">
          <Link to="/notes/new"><Upload className="size-5" aria-hidden="true" />Upload Notes</Link>
        </Button>
      </header>

      <div className="mt-6 grid gap-5 lg:mt-9 lg:grid-cols-[minmax(0,0.98fr)_minmax(0,1.02fr)] lg:gap-7">
        <Card role="region" aria-labelledby="saved-notes" className="min-w-0 gap-6 shadow-xs lg:min-h-[332px] lg:gap-9">
          <DashboardCardHeading id="saved-notes" title="Your Notes" description="Your uploaded study materials." icon={FileText} />
          <CardContent className="px-5 sm:px-6">
            {notes.resource.state === 'loading' && <LoadingState>Loading notes…</LoadingState>}
            {notes.resource.state === 'failed' && <ErrorMessage message={notes.resource.message} retry={notes.retry} />}
            {notes.resource.state === 'ready' && (visibleNotes.length ? (
              <ul className="grid gap-2.5" aria-label="Saved notes">
                {visibleNotes.map((note) => (
                  <NoteRow key={note.id} note={note} remove={api.notes.remove} onDeleted={refreshAfterNoteDeletion} />
                ))}
              </ul>
            ) : <p className="py-2 text-sm text-muted-foreground">{query ? 'No notes match your search.' : 'Upload photos of your notes to create your first quiz.'}</p>)}
          </CardContent>
        </Card>
        <Card role="region" aria-labelledby="saved-quizzes" className="min-w-0 gap-3 shadow-xs lg:min-h-[326px]">
          <DashboardCardHeading id="saved-quizzes" title="Quiz History" description="Your recent quiz attempts and scores." icon={ClipboardCheck}
            action={(
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="link" type="button" className="min-h-11 px-0" aria-label="View all quizzes">View All <ArrowRight aria-hidden="true" /></Button>
                </SheetTrigger>
                <SheetContent className="dashboard-theme w-full gap-0 border-border text-foreground sm:max-w-lg">
                  <SheetHeader className="px-6 pt-6 pr-12">
                    <SheetTitle ref={historyHeading} tabIndex={-1} className="rounded-sm">All quizzes</SheetTitle>
                    <SheetDescription>Review past attempts, retake a quiz, or delete it.</SheetDescription>
                  </SheetHeader>
                  <div className="min-h-0 overflow-y-auto px-6 pb-6">
                    {quizzes.resource.state === 'loading' && <LoadingState>Loading quizzes…</LoadingState>}
                    {quizzes.resource.state === 'failed' && <ErrorMessage message={quizzes.resource.message} retry={quizzes.retry} />}
                    {quizzes.resource.state === 'ready' && <QuizHistoryList quizzes={savedQuizzes} remove={api.quizzes.remove} refresh={refreshHistory} />}
                  </div>
                </SheetContent>
              </Sheet>
            )} />
          <CardContent className="px-5 sm:px-6">
            {quizzes.resource.state === 'loading' && <LoadingState>Loading quizzes…</LoadingState>}
            {quizzes.resource.state === 'failed' && <ErrorMessage message={quizzes.resource.message} retry={quizzes.retry} />}
            {quizzes.resource.state === 'ready' && (recentQuizzes.length
              ? <RecentQuizList quizzes={recentQuizzes} latestId={savedQuizzes[0]?.id} />
              : <p className="py-2 text-sm text-muted-foreground">{query ? 'No quizzes match your search.' : 'Your scores and past attempts will appear after you take a quiz.'}</p>)}
          </CardContent>
        </Card>
        <UsageMeter load={api.usage} />
        <StudyStreakCard />
      </div>
    </DashboardShell>
  )
}

function NoteRow({ note, remove, onDeleted }: {
  note: NoteSummary
  remove: (id: string) => Promise<void>
  onDeleted: () => void
}) {
  const notePath = '/notes/' + note.id
  const date = studyDate(note.createdAt)

  return (
    <li className="grid gap-2 rounded-xl border border-border p-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        <div className="flex min-w-0 flex-1 basis-52 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground sm:size-12" aria-hidden="true"><FileText className="size-6" /></span>
          <div className="min-w-0">
            <Link className="rounded-sm text-sm font-semibold underline-offset-4 hover:text-primary hover:underline lg:text-base 2xl:text-lg 2xl:leading-6" to={notePath}>
              Notes from <time dateTime={note.createdAt}>{date}</time>
            </Link>
            <p className="mt-0.5 text-sm leading-snug text-muted-foreground 2xl:text-base 2xl:leading-[1.203125rem]" aria-live="polite">
              {note.pageCount} {note.pageCount === 1 ? 'page' : 'pages'}{note.status === 'ready' && ' · Ready'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {note.status === 'ready' ? (
            <Button asChild variant="outline" size="sm" className="min-h-11 rounded-lg border-primary/65 bg-card px-3.5 text-primary hover:text-primary dark:border-primary/65 dark:bg-card dark:hover:bg-accent">
              <Link to={notePath + '#generate-quiz'} aria-label={'Generate quiz from notes uploaded ' + date}>
                <Sparkles aria-hidden="true" />Generate Quiz
              </Link>
            </Button>
          ) : (
            <Button type="button" variant="outline" size="sm" className="min-h-11" disabled>Generate Quiz</Button>
          )}
          <DeleteNoteAction noteId={note.id} remove={remove} onDeleted={onDeleted} label={`Delete note from ${date}`} />
        </div>
      </div>
      {note.status === 'processing' && <div className="pt-1"><NoteProgress stage="processing" /></div>}
      {note.status === 'failed' && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-destructive">
          <p>Couldn’t process these pages.</p>
          <Button asChild variant="ghost" size="sm" className="min-h-11"><Link to="/notes/new">Retry upload</Link></Button>
        </div>
      )}
    </li>
  )
}
