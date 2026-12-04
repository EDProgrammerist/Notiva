import { useAuth } from '@clerk/react'
import { useMemo } from 'react'
import { createStudyRequest } from '@/lib/axios'
import { notesService } from '@/services/notes-service'
import { quizService } from '@/services/quiz-service'
import { usageService } from '@/services/usage-service'

export function useStudyApi() {
  const { getToken } = useAuth()
  return useMemo(() => {
    const request = createStudyRequest(getToken)
    return { notes: notesService(request), quizzes: quizService(request), usage: usageService(request) }
  }, [getToken])
}
