import type { StudyRequest } from '@/lib/axios'
import type { Answer, AttemptResult, Quiz, QuizHistory, QuizInput, QuizSummary } from '@/types/study'

const route = '/quizzes/v1'

export function quizService(request: StudyRequest) {
  return {
    async list(signal: AbortSignal) {
      return (await request<{ quizzes: QuizHistory[] }>({ url: route + '/get-quizzes', signal })).quizzes
    },
    async get(id: string, signal: AbortSignal) {
      return (await request<{ quiz: Quiz }>({ url: route + '/get-quiz/' + encodeURIComponent(id), signal })).quiz
    },
    async start(input: QuizInput, requestId: string) {
      return (await request<{ quiz: QuizSummary }>({
        method: 'post', url: route + '/generate-quiz', data: input, headers: { 'Idempotency-Key': requestId },
      })).quiz
    },
    submit(id: string, submissionId: string, answers: Answer[]) {
      return request<AttemptResult>({
        method: 'post', url: route + '/submit-attempt/' + encodeURIComponent(id), data: { submissionId, answers },
      })
    },
    getAttempt(attemptId: string, signal: AbortSignal) {
      return request<AttemptResult>({ url: route + '/get-attempts/' + encodeURIComponent(attemptId), signal })
    },
    async remove(id: string) {
      await request({ method: 'post', url: route + '/delete-quiz/' + encodeURIComponent(id) })
    },
  }
}
