import type { StudyRequest } from '@/lib/axios'
import type { Note, NoteSummary } from '@/types/study'

const route = '/notes/v1'

export function notesService(request: StudyRequest) {
  return {
    async list(signal: AbortSignal) {
      return (await request<{ notes: NoteSummary[] }>({ url: route + '/get-notes', signal })).notes
    },
    async get(id: string, signal: AbortSignal) {
      return (await request<{ note: Note }>({ url: route + '/get-note/' + encodeURIComponent(id), signal })).note
    },
    async upload(photos: File[], requestId: string, onProgress: (percent: number | null) => void) {
      const body = new FormData()
      photos.forEach((photo) => body.append('images', photo))
      return (await request<{ note: Note }>({
        method: 'post', url: route + '/upload-notes', data: body, timeout: 90_000, headers: { 'Idempotency-Key': requestId },
        onUploadProgress({ loaded, total }) {
          onProgress(total && total > 0 ? Math.min(100, Math.floor((loaded / total) * 100)) : null)
        },
      })).note
    },
    async edit(id: string, transcript: string) {
      return (await request<{ note: Note }>({
        method: 'post', url: route + '/update-transcript/' + encodeURIComponent(id), data: { transcript },
      })).note
    },
    async remove(id: string) {
      await request({ method: 'post', url: route + '/delete-note/' + encodeURIComponent(id) })
    },
  }
}
