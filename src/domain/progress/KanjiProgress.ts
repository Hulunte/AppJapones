export type KanjiProgressState = 'new' | 'kana' | 'no-kana' | 'review'

export type KanjiProgress = {
  kanjiId: string
  state: KanjiProgressState
  correctCount: number
  incorrectCount: number
  correctStreak: number
  incorrectStreak: number
  lastReviewedAt: number | null
  nextReviewAt: number | null
}

const progressStates: readonly KanjiProgressState[] = ['new', 'kana', 'no-kana', 'review']

export function createInitialProgress(kanjiId: string): KanjiProgress {
  return createProgress({
    kanjiId,
    state: 'new',
    correctCount: 0,
    incorrectCount: 0,
    correctStreak: 0,
    incorrectStreak: 0,
    lastReviewedAt: null,
    nextReviewAt: null,
  })
}

export function serializeProgress(progress: KanjiProgress): unknown {
  return createProgress(progress)
}

export function deserializeProgress(input: unknown): KanjiProgress {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new TypeError('El progreso de kanji debe ser un objeto.')
  }

  const record = input as Record<string, unknown>
  return createProgress({
    kanjiId: record.kanjiId as string,
    state: record.state as KanjiProgressState,
    correctCount: record.correctCount as number,
    incorrectCount: record.incorrectCount as number,
    correctStreak: record.correctStreak as number,
    incorrectStreak: record.incorrectStreak as number,
    lastReviewedAt: record.lastReviewedAt as number | null,
    nextReviewAt: record.nextReviewAt as number | null,
  })
}

function createProgress(progress: KanjiProgress): KanjiProgress {
  validateProgress(progress)

  return Object.freeze({ ...progress })
}

function validateProgress(progress: KanjiProgress): void {
  if (typeof progress !== 'object' || progress === null) {
    throw new TypeError('El progreso de kanji debe ser un objeto.')
  }

  if (typeof progress.kanjiId !== 'string' || progress.kanjiId.trim().length === 0) {
    throw new TypeError('kanjiId debe ser un string no vacío.')
  }

  if (!progressStates.includes(progress.state)) {
    throw new TypeError('state debe ser un estado de progreso válido.')
  }

  validateNonNegativeInteger(progress.correctCount, 'correctCount')
  validateNonNegativeInteger(progress.incorrectCount, 'incorrectCount')
  validateNonNegativeInteger(progress.correctStreak, 'correctStreak')
  validateNonNegativeInteger(progress.incorrectStreak, 'incorrectStreak')
  validateTimestamp(progress.lastReviewedAt, 'lastReviewedAt')
  validateTimestamp(progress.nextReviewAt, 'nextReviewAt')

  if (
    progress.lastReviewedAt !== null &&
    progress.nextReviewAt !== null &&
    progress.nextReviewAt < progress.lastReviewedAt
  ) {
    throw new RangeError('nextReviewAt no puede ser anterior a lastReviewedAt.')
  }
}

function validateNonNegativeInteger(value: unknown, field: string): void {
  if (!Number.isInteger(value) || (value as number) < 0) {
    throw new RangeError(`${field} debe ser un entero mayor o igual a 0.`)
  }
}

function validateTimestamp(value: unknown, field: string): void {
  if (value !== null && (!Number.isInteger(value) || !Number.isFinite(value))) {
    throw new TypeError(`${field} debe ser un timestamp Unix en milisegundos o null.`)
  }
}
