import { useCallback, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ErrorMessage, LoadingState } from '@/components/common/feedback'
import { NoteProgress } from '@/components/features/notes/note-progress'
import { TranscriptEditor } from '@/components/features/notes/transcript-editor'
import { NoteUploader } from '@/components/features/notes/uploader'
import { Button } from '@/components/ui/button'
import { useResource } from '@/hooks/use-resource'
import { useStudyApi } from '@/lib/auth-token'
import { requestMessage } from '@/lib/axios'
import type { Note } from '@/types/study'

const transcriptionPending = (note: Note) => note.status === 'processing'

export function UploadNotesPage() {
  const navigate = useNavigate()
  const { notes } = useStudyApi()

  return (
    <div className="study-stack">
      <h1>Upload notes</h1>
      <p className="study-muted">Add clear photos in reading order. You’ll be able to review the text before making a quiz.</p>
      <NoteUploader upload={notes.upload} onUploaded={(id) => void navigate('/notes/' + id)} />
    </div>
  )
}

export function NotePage() {
  const { id } = useParams()
  return id ? <NoteScreen key={id} id={id} /> : <ErrorMessage message="Note not found." />
}

function NoteScreen({ id }: { id: string }) {
  const navigate = useNavigate()
  const { hash } = useLocation()
  const { notes, quizzes } = useStudyApi()
  const load = useCallback((signal: AbortSignal) => notes.get(id, signal), [id, notes])
  const { resource, retry } = useResource(load, transcriptionPending)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  async function removeNote() {
    if (deleting || !window.confirm('Delete this note and all of its quizzes and attempts?')) return
    setDeleting(true)
    setError('')
    try {
      await notes.remove(id)
      void navigate('/app', { replace: true })
    } catch (failure) {
      setError(requestMessage(failure))
      setDeleting(false)
    }
  }

  if (resource.state === 'loading') return <LoadingState>Loading note…</LoadingState>
  if (resource.state === 'failed') return <ErrorMessage message={resource.message} retry={retry} />
  const note = resource.value

  return (
    <div className="study-stack">
      <div className="study-heading">
        <h1>Review your notes</h1>
        <Button type="button" variant="outline" onClick={removeNote} disabled={deleting}>{deleting ? 'Deleting…' : 'Delete note'}</Button>
      </div>
      {error && <ErrorMessage message={error} />}
      {note.status !== 'failed' && (
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <NoteProgress stage={note.status} />
          {note.status === 'processing' && <p className="mt-2 text-sm text-muted-foreground">You can leave and check the result from your dashboard.</p>}
        </div>
      )}
      {note.status === 'failed' && (
        <div className="study-stack">
          <ErrorMessage message={note.errorMessage ?? 'Transcription failed.'} />
          <div className="study-actions"><Button asChild><Link to="/notes/new">Retry upload</Link></Button></div>
        </div>
      )}
      {note.status === 'ready' && <TranscriptEditor note={note} save={notes.edit} generate={quizzes.start} focusQuizSettings={hash === '#generate-quiz'}
        onGenerated={(quizId) => void navigate('/quiz/' + quizId)} />}
    </div>
  )
}
