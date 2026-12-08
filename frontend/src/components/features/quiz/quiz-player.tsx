import { useRef, useState, type FormEvent } from 'react'
import { ErrorMessage } from '@/components/common/feedback'
import { Button } from '@/components/ui/button'
import { requestMessage } from '@/lib/axios'
import type { Answer, AttemptResult, Quiz } from '@/types/study'

interface QuizPlayerProps {
  quiz: Quiz
  submit: (id: string, submissionId: string, answers: Answer[]) => Promise<AttemptResult>
  onSubmitted: (id: string) => void
}

export function QuizPlayer({ quiz, submit, onSubmitted }: QuizPlayerProps) {
  const [position, setPosition] = useState(0)
  const [chosen, setChosen] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submissionId = useRef<string | null>(null)
  const question = quiz.questions[position]
  const last = position === quiz.questions.length - 1

  function select(answerId: string) {
    submissionId.current = null
    setChosen((previous) => ({ ...previous, [question.id]: answerId }))
    setError('')
  }

  async function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !chosen[question.id]) return
    if (!last) {
      setPosition(position + 1)
      return
    }

    const answers = quiz.questions.map(({ id }) => ({ questionId: id, answerId: chosen[id] }))
    if (answers.some(({ answerId }) => !answerId)) return setError('Choose an answer for every question.')
    setBusy(true)
    setError('')
    try {
      submissionId.current ??= crypto.randomUUID()
      const result = await submit(quiz.id, submissionId.current, answers)
      onSubmitted(result.attempt.id)
    } catch (failure) {
      setError(requestMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="study-panel study-stack" onSubmit={advance}>
      <p className="study-muted tabular-nums" role="status">Question {position + 1} of {quiz.questions.length}</p>
      <fieldset className="study-stack" disabled={busy}>
        <legend>{question.prompt}</legend>
        {question.options.map((option) => (
          <label className="study-choice study-answer" key={option.id}>
            <input type="radio" name={question.id} value={option.id} checked={chosen[question.id] === option.id}
              onChange={() => select(option.id)} />
            {option.label}
          </label>
        ))}
      </fieldset>
      {error && <ErrorMessage message={error} />}
      <div className="study-actions">
        <Button type="button" variant="outline" disabled={busy || position === 0} onClick={() => setPosition(position - 1)}>Previous</Button>
        <Button type="submit" disabled={busy || !chosen[question.id]}>{busy ? 'Scoring…' : last ? 'Submit quiz' : 'Next question'}</Button>
      </div>
    </form>
  )
}
