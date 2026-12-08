import type { RequestHandler } from 'express'
import { fileTypeFromBuffer } from 'file-type'
import multer from 'multer'
import { ApiError } from '../lib/api-error.js'
import { MAX_IMAGE_BYTES, MAX_PAGES, MAX_UPLOAD_BYTES } from '../validators/study-input.js'

const supported = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
export type StudyImage = { mimeType: string; bytes: Buffer }

export function acceptPhotoUpload(): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { files: MAX_PAGES, fileSize: MAX_IMAGE_BYTES + 1, fields: 0, parts: MAX_PAGES + 1 },
  }).array('images', MAX_PAGES)
  let activeUploads = 0

  return (request, response, next) => {
    if (!request.is('multipart/form-data')) return next(new ApiError(415, 'Upload photos as multipart form data.'))
    if (activeUploads >= 3) return next(new ApiError(429, 'Uploads are busy. Try again shortly.'))

    activeUploads += 1
    let released = false
    function release() {
      if (released) return
      released = true
      activeUploads -= 1
    }
    response.once('finish', release)
    response.once('close', release)

    upload(request, response, (error: unknown) => {
      if (!error) return next()
      if (error instanceof multer.MulterError && error.code !== 'LIMIT_UNEXPECTED_FILE' && error.code !== 'LIMIT_FIELD_COUNT') {
        return next(new ApiError(413, 'Upload up to five photos, each no larger than 5 MiB.'))
      }
      return next(new ApiError(400, 'The upload was incomplete or contained an unexpected field.'))
    })
  }
}

export async function validatePhotos(files: Express.Request['files']): Promise<StudyImage[]> {
  if (!Array.isArray(files) || files.length === 0) throw new ApiError(400, 'Choose at least one photo.')
  if (files.some((file) => file.size > MAX_IMAGE_BYTES) || files.reduce((size, file) => size + file.size, 0) > MAX_UPLOAD_BYTES) {
    throw new ApiError(413, 'Each photo must be at most 5 MiB and the full upload at most 14 MiB.')
  }
  return Promise.all(files.map(async (file) => {
    const detected = await fileTypeFromBuffer(file.buffer).catch(() => undefined)
    if (!detected || !supported.has(detected.mime)) throw new ApiError(415, 'Use JPEG, PNG, WebP, HEIC, or HEIF photos.')
    return { bytes: file.buffer, mimeType: detected.mime }
  }))
}
