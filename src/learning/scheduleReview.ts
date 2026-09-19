import {
  serializeProgress,
  type KanjiProgress,
} from '../domain/progress/KanjiProgress'

export const INITIAL_REVIEW_INTERVAL_MS = 24 * 60 * 60 * 1000
const MAX_REVIEW_INTERVAL_MS = 30 * INITIAL_REVIEW_INTERVAL_MS
const MAX_REVIEW_INTERVAL_DAYS = 30

export type ReviewResult = 'correct' | 'incorrect'

/**
 * Calcula de forma pura el intervalo de repaso en días.
 */
export function scheduleReview(
  currentIntervalDays: number,
  result: ReviewResult,
): number
/** @deprecated Use scheduleReview(currentIntervalDays, result). */
export function scheduleReview(
  progress: KanjiProgress,
  isCorrect: boolean,
  now: number,
): KanjiProgress
export function scheduleReview(
  currentIntervalDaysOrProgress: number | KanjiProgress,
  resultOrIsCorrect: ReviewResult | boolean,
  now?: number,
): number | KanjiProgress {
  if (typeof currentIntervalDaysOrProgress === 'number') {
    return scheduleIntervalDays(currentIntervalDaysOrProgress, resultOrIsCorrect)
  }

  return scheduleProgress(
    currentIntervalDaysOrProgress,
    resultOrIsCorrect as boolean,
    now,
  )
}

/**
 * Compatibilidad temporal con la programación basada en el objeto de progreso.
 */
function scheduleProgress(
  progress: KanjiProgress,
  isCorrect: boolean,
  now: number | undefined,
): KanjiProgress {
  if (typeof now !== 'number' || !Number.isInteger(now) || now <= 0) {
    throw new TypeError('now debe ser un timestamp Unix en milisegundos mayor que 0.')
  }

  const reviewedAt = now

  const interval = isCorrect
    ? Math.min(currentReviewInterval(progress) * 2, MAX_REVIEW_INTERVAL_MS)
    : INITIAL_REVIEW_INTERVAL_MS

  return serializeProgress({
    ...progress,
    lastReviewedAt: reviewedAt,
    nextReviewAt: reviewedAt + interval,
  }) as KanjiProgress
}

function scheduleIntervalDays(
  currentIntervalDays: number,
  result: ReviewResult | boolean,
): number {
  if (!Number.isFinite(currentIntervalDays) || currentIntervalDays <= 0) {
    throw new RangeError('currentIntervalDays debe ser un número mayor que 0.')
  }

  if (result !== 'correct' && result !== 'incorrect') {
    throw new TypeError('result debe ser "correct" o "incorrect".')
  }

  return result === 'correct'
    ? Math.min(currentIntervalDays * 2, MAX_REVIEW_INTERVAL_DAYS)
    : 1
}

function currentReviewInterval(progress: KanjiProgress): number {
  if (progress.lastReviewedAt === null || progress.nextReviewAt === null) {
    return INITIAL_REVIEW_INTERVAL_MS
  }

  const interval = progress.nextReviewAt - progress.lastReviewedAt
  return interval > 0 ? interval : INITIAL_REVIEW_INTERVAL_MS
}
