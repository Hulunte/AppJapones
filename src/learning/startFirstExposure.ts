import {
  createInitialProgress,
  serializeProgress,
  type KanjiProgress,
} from '../domain/progress/KanjiProgress'
import type { ProgressRepository } from '../data/repositories/ProgressRepository'

/** Registra que un kanji nuevo ha completado su primera exposición. */
export async function startFirstExposure(
  kanjiId: string,
  now: number,
  repository: ProgressRepository,
): Promise<KanjiProgress> {
  void now

  if (kanjiId.trim().length === 0) {
    throw new TypeError('kanjiId debe ser un string no vacío.')
  }

  const existingProgress = await repository.get(kanjiId)
  const progress = existingProgress ?? createInitialProgress(kanjiId)

  if (progress.state !== 'new') {
    throw new Error('La primera exposición solo puede iniciarse para un kanji nuevo.')
  }

  const updatedProgress = serializeProgress({
    ...progress,
    state: 'kana',
    lastReviewedAt: null,
    nextReviewAt: null,
  }) as KanjiProgress

  await repository.save(updatedProgress)

  return updatedProgress
}
