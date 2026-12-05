import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ErrorMessage } from '@/components/common/feedback'
import { Button } from '@/components/ui/button'
import { requestMessage } from '@/lib/axios'
import type { Note, QuestionType, QuizInput, QuizSummary } from '@/types/study'

interface TranscriptEditorProps {
  note: Note
  save: (id: string, transcript: string) => Promise<Note>
  generate: (input: QuizInput, requestId: string) => Promise<QuizSummary>
  onGenerated: (id: string) => void
  focusQuizSettings: boolean
}

export function TranscriptEditor({ note, save, generate, onGenerated, focusQuizSettings }: TranscriptEditorProps) {
  const [saved, setSaved] = useState(note.transcript ?? '')
  const [draft, setDraft] = useState(saved)
  const [count, setCount] = useState('10')
  const [types, setTypes] = useState<QuestionType[]>(['multiple_choice', 'true_false'])
  const [operation, setOperation] = useState<'save' | 'generate' | null>(null)
  const [error, setError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [notice, setNotice] = useState('')
  const requestId = useRef<string | null>(null)
  const quizHeading = useRef<HTMLHeadingElement>(null)
  const busy = operation !== null
  const changed = draft.trim() !== saved

  useEffect(() => {
    if (focusQuizSettings) quizHeading.current?.focus()
  }, [focusQuizSettings])

  async function saveTranscript(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !changed) return
    if (draft.trim().length < 40) return setSaveError('Enter at least 40 characters of readable notes.')
    setOperation('save')
    setSaveError('')
    setNotice('')
    try {
      const updated = await save(note.id, draft.trim())
      const transcript = updated.transcript ?? ''
      setSaved(transcript)
      setDraft(transcript)
      requestId.current = null
      setNotice('Transcript saved.')
    } catch (failure) {
      setSaveError(requestMessage(failure))
    } finally {
      setOperation(null)
    }
  }

  async function generateQuiz(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || changed) return
    const questionCount = Number(count)
    if (!Number.isInteger(questionCount) || questionCount < 10 || questionCount > 30 || !types.length) {
      return setError('Choose 10–30 questions and at least one question type.')
    }
    setOperation('generate')
    setError('')
    try {
      requestId.current ??= crypto.randomUUID()
      const quiz = await generate({ noteId: note.id, count: questionCount, types }, requestId.current)
      onGenerated(quiz.id)
    } catch (failure) {
      setError(requestMessage(failure))
    } finally {
      setOperation(null)
    }
  }

  function toggleType(type: QuestionType) {
    requestId.current = null
    setTypes((previous) => previous.includes(type) ? previous.filter((entry) => entry !== type) : [...previous, type])
  }

  return (
    <div className="study-stack">
      <form className="study-panel study-stack" onSubmit={saveTranscript}>
        <label htmlFor="note-transcript">Transcript</label>
        <textarea id="note-transcript" className="study-input" rows={12} required minLength={40} maxLength={30_000}
          value={draft} disabled={busy} onChange={(event) => { setDraft(event.target.value); setNotice(''); setSaveError('') }} />
        {saveError && <ErrorMessage message={saveError} />}
        <div className="study-actions">
          <Button type="submit" variant="outline" disabled={busy || !changed}>{operation === 'save' ? 'Saving…' : 'Save changes'}</Button>
          {notice && <p role="status" className="study-muted">{notice}</p>}
        </div>
      </form>
      <form className="study-panel study-stack" onSubmit={generateQuiz}>
        <h2 id="generate-quiz" ref={quizHeading} tabIndex={-1} className="scroll-mt-6">Create a quiz</h2>
        <label htmlFor="quiz-count">Number of questions</label>
        <input id="quiz-count" className="study-input study-count" type="number" min={10} max={30} required
          value={count} disabled={busy} onChange={(event) => { requestId.current = null; setCount(event.target.value) }} />
        <fieldset className="study-stack" disabled={busy}>
          <legend>Question types</legend>
          <label className="study-choice"><input type="checkbox" checked={types.includes('multiple_choice')} onChange={() => toggleType('multiple_choice')} /> Multiple choice</label>
          <label className="study-choice"><input type="checkbox" checked={types.includes('true_false')} onChange={() => toggleType('true_false')} /> True or false</label>
        </fieldset>
        {changed && <p className="study-muted">Save your transcript edits before generating.</p>}
        {error && <ErrorMessage message={error} />}
        <div className="study-actions">
          <Button type="submit" disabled={busy || changed || !types.length}>{operation === 'generate' ? 'Starting…' : 'Generate quiz'}</Button>
        </div>
      </form>
    </div>
  )
}
