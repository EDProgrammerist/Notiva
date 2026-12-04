import axios, { type AxiosRequestConfig } from 'axios'

const baseURL = import.meta.env.VITE_API_BASE_URL?.trim()
  || (import.meta.env.DEV ? 'http://localhost:7000/api' : '/api')

const http = axios.create({ baseURL, timeout: 20_000 })

interface ApiEnvelope<T> {
  status: 'success'
  data: T
}

interface ApiErrorBody {
  message?: string
  retryAt?: string
}

export type StudyRequest = <T>(config: AxiosRequestConfig) => Promise<T>

export function createStudyRequest(getToken: (options?: { skipCache?: boolean }) => Promise<string | null>): StudyRequest {
  return async <T,>(config: AxiosRequestConfig) => {
    async function send(skipCache: boolean) {
      const token = await getToken(skipCache ? { skipCache: true } : undefined)
      if (!token) throw new Error('Your session expired. Sign in again to continue.')

      return http.request<ApiEnvelope<T>>({
        ...config,
        headers: { ...config.headers, Authorization: 'Bearer ' + token },
      })
    }

    const { data } = await send(false).catch((error: unknown) => {
      if (axios.isAxiosError(error) && error.response?.status === 401 && !config.signal?.aborted) return send(true)
      throw error
    })
    if (data?.status !== 'success' || data.data === undefined) throw new Error('The server returned an unexpected response.')
    return data.data
  }
}

export function requestMessage(error: unknown) {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    if (error.response?.status === 401) return 'Your session expired. Sign in again to continue.'
    const message = error.response?.data?.message
    const retryAt = error.response?.data?.retryAt
    if (typeof message === 'string' && retryAt) return message + ' Try again after ' + new Date(retryAt).toLocaleString() + '.'
    if (typeof message === 'string') return message
    return 'Could not reach the study service. Try again.'
  }
  return error instanceof Error ? error.message : 'Something went wrong. Try again.'
}
