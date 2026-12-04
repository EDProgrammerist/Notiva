import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorMessage } from '@/components/common/feedback'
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
  const [deleting, setDeleting] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function deleteQuiz(id: string) {
    if (deleting || !window.confirm('Delete this quiz and all of its attempts?')) return
    setDeleting(id)
    setError('')
    try {
      await remove(id)
      refresh()
    } catch (failure) {
      setError(requestMessage(failure))
    } finally {
      setDeleting(null)
    }
  }

  if (!quizzes.length) return <p className="study-muted">Your quizzes and scores will appear here.</p>

  return (
    <div className="study-stack">
      {error && <ErrorMessage message={error} />}
      <ul className="study-list">
        {quizzes.map((quiz) => (
          <li className="study-stack" key={quiz.id}>
            <div className="study-row">
              <div>
                <Link to={'/quiz/' + quiz.id}>Quiz from {studyDate(quiz.createdAt)}</Link>
                <p className="study-muted">
                  {quiz.status === 'ready' ? `${quiz.questionCount} questions` : quiz.status === 'processing' ? 'Generating questions…' : 'Generation failed'}
                </p>
              </div>
              <Button type="button" variant="ghost" size="sm" disabled={deleting !== null}
                aria-label={'Delete quiz from ' + studyDate(quiz.createdAt)} onClick={() => void deleteQuiz(quiz.id)}>
                {deleting === quiz.id ? 'Deleting…' : 'Delete'}
              </Button>
            </div>
            {quiz.attempts.length > 0 && (
              <details>
                <summary>Past attempts ({quiz.attempts.length})</summary>
                <ul className="study-attempt-list">
                  {quiz.attempts.map((attempt) => (
                    <li key={attempt.id}>
                      <Link to={'/quiz/' + quiz.id + '/results?attempt=' + attempt.id}>
                        {attempt.score} of {attempt.total} · {studyDate(attempt.createdAt)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
