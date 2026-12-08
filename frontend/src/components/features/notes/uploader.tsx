import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { ErrorMessage } from '@/components/common/feedback'
import { NoteProgress } from '@/components/features/notes/note-progress'
import { Button } from '@/components/ui/button'
import { requestMessage } from '@/lib/axios'
import type { Note } from '@/types/study'

const supportedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
const photoExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif']
const photoAccept = [...supportedTypes, ...photoExtensions].join(',')
const photoFormats = 'JPEG, PNG, WebP, HEIC, or HEIF'
const mebibyte = 1024 ** 2

function hasSupportedPhotoType({ name, type }: File) {
  if (supportedTypes.has(type)) return true
  if (type && type !== 'application/octet-stream') return false
  const filename = name.toLowerCase()
  return photoExtensions.some((extension) => filename.endsWith(extension))
}

interface NoteUploaderProps {
  upload: (photos: File[], requestId: string, onProgress: (percent: number | null) => void) => Promise<Note>
  onUploaded: (id: string) => void
}

export function NoteUploader({ upload, onUploaded }: NoteUploaderProps) {
  const [photos, setPhotos] = useState<File[]>([])
  const [error, setError] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploadPercent, setUploadPercent] = useState<number | null>(null)
  const requestId = useRef<string | null>(null)
  const submitting = useRef(false)

  function replacePhotos(next: File[]) {
    requestId.current = null
    setPhotos(next)
    setError('')
    setUploadError('')
  }

  function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (!selected.length) return
    const next = [...photos, ...selected]
    if (next.length > 5) return setError('You can add up to five photos.')
    if (!selected.every(hasSupportedPhotoType)) return setError(`Choose ${photoFormats} photos.`)
    if (selected.some((photo) => photo.size === 0 || photo.size > 5 * mebibyte)) return setError('Each photo must be non-empty and at most 5 MiB.')
    if (next.reduce((total, photo) => total + photo.size, 0) > 14 * mebibyte) return setError('Keep the full upload at 14 MiB or less.')
    replacePhotos(next)
  }

  function movePhoto(index: number, offset: number) {
    const next = [...photos]
    const [file] = next.splice(index, 1)
    next.splice(index + offset, 0, file)
    replacePhotos(next)
  }

  async function submitPhotos() {
    if (submitting.current || !photos.length) return
    submitting.current = true
    setBusy(true)
    setError('')
    setUploadError('')
    setUploadPercent(null)
    try {
      requestId.current ??= crypto.randomUUID()
      const note = await upload(photos, requestId.current, (percent) => {
        if (submitting.current) setUploadPercent(percent)
      })
      onUploaded(note.id)
    } catch (failure) {
      setUploadError(requestMessage(failure))
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submitPhotos()
  }

  return (
    <form className="study-panel study-stack" onSubmit={handleSubmit}>
      <div className="study-stack">
        <label htmlFor="note-photos">Choose note photos</label>
        <input id="note-photos" className="study-file" type="file" multiple
          accept={photoAccept} aria-describedby="photo-limits" disabled={busy} onChange={addPhotos} />
        <p className="study-muted" id="photo-limits">Up to 5 {photoFormats} photos of handwritten or printed notes. 5 MiB each and 14 MiB combined.</p>
      </div>
      {photos.length > 0 && (
        <ol className="study-list">
          {photos.map((photo, index) => (
            <li className="study-row" key={index}>
              <span className="study-filename">{index + 1}. {photo.name}</span>
              <div className="study-actions">
                <Button type="button" variant="outline" size="sm" disabled={busy || index === 0} aria-label={`Move page ${index + 1} up`} onClick={() => movePhoto(index, -1)}>Up</Button>
                <Button type="button" variant="outline" size="sm" disabled={busy || index === photos.length - 1} aria-label={`Move page ${index + 1} down`} onClick={() => movePhoto(index, 1)}>Down</Button>
                <Button type="button" variant="ghost" size="sm" disabled={busy} aria-label={`Remove page ${index + 1}`} onClick={() => replacePhotos(photos.filter((_, photoIndex) => photoIndex !== index))}>Remove</Button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <p className="study-muted">Free-tier Gemini may use submitted content to improve Google products. Keep personal, sensitive, or confidential information out of your photos.</p>
      {error && <ErrorMessage message={error} />}
      <div className="study-actions">
        <Button type="submit" disabled={busy || !photos.length}>{busy ? 'Uploading…' : 'Read my notes'}</Button>
      </div>
      <NoteProgress stage={busy ? 'uploading' : null} uploadPercent={uploadPercent} />
      {uploadError && <ErrorMessage message={uploadError} retry={() => void submitPhotos()} retryLabel="Retry" />}
    </form>
  )
}
