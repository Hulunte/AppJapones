import {
  serializeProgress,
  type KanjiProgress,
} from '../domain/progress/KanjiProgress'

export const INITIAL_REVIEW_INTERVAL_MS = 24 * 60 * 60 * 1000
const MAX_REVIEW_INTERVAL_MS = 30 * INITIAL_REVIEW_INTERVAL_MS

/**
 * Programa el siguiente repaso a partir del resultado de una respuesta.
 * Un error reinicia el intervalo para que el kanji vuelva a mostrarse antes.
 */
export function scheduleReview(
  progress: KanjiProgress,
  isCorrect: boolean,
  now: number,
): KanjiProgress {
  if (!Number.isInteger(now) || now <= 0) {
    throw new TypeError('now debe ser un timestamp Unix en milisegundos mayor que 0.')
  }

  const interval = isCorrect
    ? Math.min(currentReviewInterval(progress) * 2, MAX_REVIEW_INTERVAL_MS)
    : INITIAL_REVIEW_INTERVAL_MS

  return serializeProgress({
    ...progress,
    lastReviewedAt: now,
    nextReviewAt: now + interval,
  }) as KanjiProgress
}

function currentReviewInterval(progress: KanjiProgress): number {
  if (progress.lastReviewedAt === null || progress.nextReviewAt === null) {
    return INITIAL_REVIEW_INTERVAL_MS
  }

  const interval = progress.nextReviewAt - progress.lastReviewedAt
  return interval > 0 ? interval : INITIAL_REVIEW_INTERVAL_MS
}
