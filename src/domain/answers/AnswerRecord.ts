import type { KanjiProgressState } from '../progress/KanjiProgress'

export type LearningState = KanjiProgressState

export type AnswerRecord = {
  id: string
  kanjiId: string
  submittedAnswer: string
  isCorrect: boolean
  answeredAt: number
  learningState: LearningState
}

const learningStates: readonly LearningState[] = ['new', 'kana', 'no-kana', 'review']

export function createAnswerRecord(input: AnswerRecord): AnswerRecord {
  if (typeof input !== 'object' || input === null) {
    throw new TypeError('El registro de respuesta debe ser un objeto.')
  }

  if (typeof input.id !== 'string' || input.id.trim().length === 0) {
    throw new TypeError('id debe ser un string no vacío.')
  }

  if (typeof input.kanjiId !== 'string' || input.kanjiId.trim().length === 0) {
    throw new TypeError('kanjiId debe ser un string no vacío.')
  }

  if (typeof input.submittedAnswer !== 'string') {
    throw new TypeError('submittedAnswer debe ser un string.')
  }

  if (typeof input.isCorrect !== 'boolean') {
    throw new TypeError('isCorrect debe ser booleano.')
  }

  if (!Number.isInteger(input.answeredAt) || !Number.isFinite(input.answeredAt) || input.answeredAt <= 0) {
    throw new RangeError('answeredAt debe ser un timestamp Unix en milisegundos mayor que 0.')
  }

  if (!learningStates.includes(input.learningState)) {
    throw new TypeError('learningState debe ser un estado de aprendizaje válido.')
  }

  return Object.freeze({ ...input, submittedAnswer: input.submittedAnswer.trim() })
}

export function serializeAnswerRecord(record: AnswerRecord): AnswerRecord {
  return createAnswerRecord(record)
}

export function deserializeAnswerRecord(input: unknown): AnswerRecord {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new TypeError('El registro de respuesta debe ser un objeto.')
  }

  const record = input as Record<string, unknown>
  return createAnswerRecord({
    id: record.id as string,
    kanjiId: record.kanjiId as string,
    submittedAnswer: record.submittedAnswer as string,
    isCorrect: record.isCorrect as boolean,
    answeredAt: record.answeredAt as number,
    learningState: record.learningState as LearningState,
  })
}
