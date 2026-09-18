import {
  serializeProgress,
  type KanjiProgress,
} from '../domain/progress/KanjiProgress'
import type { ProgressRepository } from '../data/repositories/ProgressRepository'

/** Promueve un kanji de aprendizaje con kana a recuperación sin kana. */
export async function promoteToNoKana(
  kanjiId: string,
  now: number,
  repository: ProgressRepository,
): Promise<KanjiProgress> {
  void now

  if (kanjiId.trim().length === 0) {
    throw new TypeError('kanjiId debe ser un string no vacío.')
  }

  const progress = await repository.get(kanjiId)

  if (progress === undefined) {
    throw new Error('No existe progreso para el kanji indicado.')
  }

  if (progress.state !== 'kana') {
    throw new Error('La promoción sin kana solo puede realizarse desde el estado kana.')
  }

  if (progress.correctStreak < 2) {
    throw new Error('La promoción sin kana requiere al menos dos aciertos consecutivos.')
  }

  const updatedProgress = serializeProgress({
    ...progress,
    state: 'no-kana',
  }) as KanjiProgress

  await repository.save(updatedProgress)

  return updatedProgress
}
