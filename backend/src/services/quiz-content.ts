import { randomUUID } from 'node:crypto'
import type { questions } from '../db/schema.js'
import { ApiError } from '../lib/api-error.js'
import type { GeneratedQuestion } from '../lib/gemini.js'

const textKey = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const normalizeSpace = (text: string) => text.replace(/\s+/gu, ' ').trim()

function optionKey(text: string) {
  const value = normalizeSpace(text.normalize('NFC')).toLowerCase()
  const plain = value.replace(/[.!?,;:]+$/u, '').replace(/^\(([^()]+)\)$/u, '$1').trim()
  return /^[\p{L}\p{M}\p{N} ]+$/u.test(plain) ? plain : value
}

export function supportedQuestions(transcript: string, proposed: GeneratedQuestion[], types: GeneratedQuestion['type'][], limit: number) {
  const source = normalizeSpace(transcript)
  const seen = new Set<string>()
  const accepted: Omit<typeof questions.$inferInsert, 'quizId'>[] = []
  for (const item of proposed) {
    if (accepted.length === limit) break
    const promptKey = textKey(item.prompt)
    const sourceQuote = normalizeSpace(item.sourceQuote)
    const optionKeys = item.options.map(optionKey)
    const expectedOptions = item.type === 'true_false' ? 2 : 4
    if (!types.includes(item.type) || !promptKey || seen.has(promptKey) || !source.includes(sourceQuote)
      || item.options.length !== expectedOptions || optionKeys.some((key) => !key)
      || new Set(optionKeys).size !== expectedOptions || item.correctIndex >= expectedOptions) continue

    const options = item.options.map((label) => ({ id: randomUUID(), label }))
    seen.add(promptKey)
    accepted.push({
      position: accepted.length + 1, type: item.type, prompt: item.prompt, options,
      correctAnswerId: options[item.correctIndex].id, explanation: item.explanation, sourceQuote,
    })
  }
  return accepted
}

type Answer = { questionId: string; answerId: string }

export function reviewAnswers(items: (typeof questions.$inferSelect)[], answers: Answer[]) {
  const byQuestion = new Map(answers.map(({ questionId, answerId }) => [questionId, answerId]))
  if (answers.length !== items.length || byQuestion.size !== items.length) {
    throw new ApiError(400, 'Choose one answer for every question.')
  }

  return items.map(({ id, prompt, options, correctAnswerId, explanation, sourceQuote }) => {
    const selected = options.find((option) => option.id === byQuestion.get(id))
    const correct = options.find((option) => option.id === correctAnswerId)
    if (!selected) throw new ApiError(400, 'One of the answers is invalid for this quiz.')
    if (!correct) throw new Error('The stored answer key is invalid.')
    return { questionId: id, prompt, selected, correct, isCorrect: selected.id === correct.id, explanation, sourceQuote }
  })
}
