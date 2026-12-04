import type { StudyRequest } from '@/lib/axios'
import type { Usage } from '@/types/study'

export function usageService(request: StudyRequest) {
  return async (signal: AbortSignal) => (await request<{ usage: Usage }>({ url: '/usage/v1/get-usage', signal })).usage
}
