import { z } from 'zod'
import { questionType } from '../db/schema.js'
import { ApiError } from '../lib/api-error.js'

export const MAX_PAGES = 5
export const MAX_IMAGE_BYTES = 5 * 1024 ** 2
export const MAX_UPLOAD_BYTES = 14 * 1024 ** 2
export const MIN_TRANSCRIPT_LENGTH = 40
export const MAX_TRANSCRIPT_LENGTH = 30_000
export const MIN_QUESTIONS = 10
export const MAX_QUESTIONS = 30

export const idSchema = z.uuid()
export const transcriptSchema = z.string().trim().min(MIN_TRANSCRIPT_LENGTH).max(MAX_TRANSCRIPT_LENGTH)
export const quizInputSchema = z.object({
  noteId: idSchema,
  count: z.number().int().min(MIN_QUESTIONS).max(MAX_QUESTIONS),
  types: z.array(z.enum(questionType.enumValues)).min(1).max(2).refine((types) => new Set(types).size === types.length),
}).strict()
export const attemptInputSchema = z.object({
  submissionId: idSchema,
  answers: z.array(z.object({ questionId: idSchema, answerId: z.string().min(1).max(64) }).strict())
    .min(MIN_QUESTIONS).max(MAX_QUESTIONS),
}).strict()

export function validateInput<T>(schema: z.ZodType<T>, value: unknown, message: string): T {
  const result = schema.safeParse(value)
  if (!result.success) throw new ApiError(400, message)
  return result.data
}
