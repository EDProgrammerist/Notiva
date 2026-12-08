import { useCallback } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ErrorMessage, LoadingState } from '@/components/common/feedback'
import { QuizPlayer } from '@/components/features/quiz/quiz-player'
import { Button } from '@/components/ui/button'
import { useResource } from '@/hooks/use-resource'
import { useStudyApi } from '@/lib/auth-token'
import type { Quiz } from '@/types/study'

const generationPending = (quiz: Quiz) => quiz.status === 'processing'

export function QuizPage() {
  const { id } = useParams()
  return id ? <QuizScreen key={id} id={id} /> : <ErrorMessage message="Quiz not found." />
}

function QuizScreen({ id }: { id: string }) {
  const navigate = useNavigate()
  const { quizzes } = useStudyApi()
  const load = useCallback((signal: AbortSignal) => quizzes.get(id, signal), [id, quizzes])
  const { resource, retry } = useResource(load, generationPending)

  if (resource.state === 'loading') return <LoadingState>Loading quiz…</LoadingState>
  if (resource.state === 'failed') return <ErrorMessage message={resource.message} retry={retry} />
  const quiz = resource.value

  return (
    <div className="study-stack">
      <h1>Practice quiz</h1>
      {quiz.status === 'processing' && <LoadingState>Writing questions… You can return to this quiz from your dashboard.</LoadingState>}
      {quiz.status === 'failed' && (
        <>
          <ErrorMessage message={quiz.errorMessage ?? 'Could not create a quiz.'} />
          <div className="study-actions"><Button asChild><Link to={'/notes/' + quiz.noteId}>Back to transcript</Link></Button></div>
        </>
      )}
      {quiz.status === 'ready' && quiz.questions.length > 0 && (
        <>
          {quiz.questions.length < quiz.requestedCount && (
            <p className="study-message" role="status">Your notes supported {quiz.questions.length} of the {quiz.requestedCount} requested questions.</p>
          )}
          <QuizPlayer quiz={quiz} submit={quizzes.submit}
            onSubmitted={(attemptId) => void navigate('/quiz/' + id + '/results?attempt=' + attemptId)} />
        </>
      )}
    </div>
  )
}

export function QuizResultsPage() {
  const { id } = useParams()
  const [search] = useSearchParams()
  const attemptId = search.get('attempt')
  if (!id || !attemptId) {
    return (
      <div className="study-stack">
        <h1>Quiz results</h1>
        <p>Submit a quiz or open a past attempt from your dashboard.</p>
        <Link to={id ? '/quiz/' + id : '/app'}>{id ? 'Go to the quiz' : 'Go to the dashboard'}</Link>
      </div>
    )
  }
  return <ResultsScreen key={id + attemptId} id={id} attemptId={attemptId} />
}

function ResultsScreen({ id, attemptId }: { id: string; attemptId: string }) {
  const { quizzes } = useStudyApi()
  const load = useCallback((signal: AbortSignal) => quizzes.getAttempt(attemptId, signal), [attemptId, quizzes])
  const { resource, retry } = useResource(load)

  if (resource.state === 'loading') return <LoadingState>Loading results…</LoadingState>
  if (resource.state === 'failed') return <ErrorMessage message={resource.message} retry={retry} />
  const { attempt, review } = resource.value
  if (attempt.quizId !== id) return <ErrorMessage message="Attempt not found for this quiz." />

  return (
    <div className="study-stack">
      <div className="study-heading">
        <h1>Quiz results</h1>
        <Button asChild variant="outline"><Link to={'/quiz/' + id}>Retake quiz</Link></Button>
      </div>
      <p className="study-score font-display tabular-nums">{attempt.score} of {attempt.total} correct</p>
      <ol className="study-list">
        {review.map((answer, index) => (
          <li className="study-panel study-stack" key={answer.questionId}>
            <h2>{index + 1}. {answer.prompt}</h2>
            <p><strong>{answer.isCorrect ? 'Correct' : 'Incorrect'}</strong> · Your answer: {answer.selected.label}</p>
            {!answer.isCorrect && <p>Correct answer: {answer.correct.label}</p>}
            <p>{answer.explanation}</p>
            <blockquote className="study-quote">{answer.sourceQuote}</blockquote>
          </li>
        ))}
      </ol>
    </div>
  )
}
