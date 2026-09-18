import type { AnswerHistoryRepository } from '../data/repositories/AnswerHistoryRepository'
import type { ProgressRepository } from '../data/repositories/ProgressRepository'

export type ProgressSummary = {
  masteredCount: number
  learningCount: number
  pendingReviewsCount: number
  totalErrors: number
}

/** Calcula el resumen únicamente a partir de los registros ya persistidos. */
export async function getProgressSummary(
  progressRepository: ProgressRepository,
  answerHistoryRepository: AnswerHistoryRepository,
  now: number,
): Promise<ProgressSummary> {
  if (!Number.isInteger(now) || !Number.isFinite(now)) {
    throw new TypeError('now debe ser un timestamp Unix válido en milisegundos.')
  }

  const [progresses] = await Promise.all([
    progressRepository.getAll(),
    answerHistoryRepository.getAll(),
  ])

  return progresses.reduce<ProgressSummary>((summary, progress) => ({
    masteredCount: summary.masteredCount + (progress.state === 'review' ? 1 : 0),
    learningCount: summary.learningCount + (
      progress.state === 'new' || progress.state === 'kana' || progress.state === 'no-kana' ? 1 : 0
    ),
    pendingReviewsCount: summary.pendingReviewsCount + (
      progress.nextReviewAt !== null && progress.nextReviewAt <= now ? 1 : 0
    ),
    totalErrors: summary.totalErrors + progress.incorrectCount,
  }), {
    masteredCount: 0,
    learningCount: 0,
    pendingReviewsCount: 0,
    totalErrors: 0,
  })
}
