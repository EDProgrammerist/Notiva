export type StudyStatus = 'processing' | 'ready' | 'failed'
export type QuestionType = 'multiple_choice' | 'true_false'

export interface NoteSummary {
  id: string
  status: StudyStatus
  pageCount: number
  createdAt: string
  updatedAt: string
}

export interface Note extends NoteSummary {
  transcript: string | null
  errorMessage: string | null
}

export interface QuizSummary {
  id: string
  noteId: string
  status: StudyStatus
  types: QuestionType[]
  requestedCount: number
  questionCount: number | null
  errorMessage: string | null
  createdAt: string
}

export interface Option {
  id: string
  label: string
}

export interface Question {
  id: string
  position: number
  type: QuestionType
  prompt: string
  options: Option[]
}

export interface Attempt {
  id: string
  quizId: string
  score: number
  total: number
  createdAt: string
}

export type Quiz = QuizSummary & { questions: Question[] }
export type QuizHistory = QuizSummary & { attempts: Attempt[] }
export type QuizInput = { noteId: string; count: number; types: QuestionType[] }
export type Answer = { questionId: string; answerId: string }

export interface AttemptResult {
  attempt: Attempt
  review: {
    questionId: string
    prompt: string
    selected: Option
    correct: Option
    isCorrect: boolean
    explanation: string
    sourceQuote: string
  }[]
}

export interface Usage {
  used: number
  limit: number | null
  remaining: number | null
  resetsAt: string
}
