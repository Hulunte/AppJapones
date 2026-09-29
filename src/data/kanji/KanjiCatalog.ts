import extendedRecords from '../kanji.extended.json'
import joyoRecords from '../kanji.joyo.json'
import type { KanjiProgress } from '../../domain/progress/KanjiProgress'
import type { ProgressRepository } from '../repositories/ProgressRepository'
import { importKanjiRecords } from './KanjiDataImporter'
import type { Kanji } from '../../domain/kanji/Kanji'

export const BASIC_KANJI_COUNT = 2136
export const INITIAL_UNLOCKED_COUNT = 10
export const CORRECT_ANSWERS_PER_UNLOCK = 5

/** Catálogo completo validado: Jōyō primero y ampliación después. */
export const allKanji = Object.freeze(importKanjiRecords([
  ...joyoRecords,
  ...extendedRecords,
]))

/**
 * Calcula los lotes disponibles sin perder compatibilidad con instalaciones
 * que ya tienen progreso para los diez registros originales.
 */
export function getUnlockedKanji(
  catalog: readonly Kanji[],
  progress: readonly KanjiProgress[],
  correctAnswersPerUnlock = CORRECT_ANSWERS_PER_UNLOCK,
): readonly (typeof allKanji)[number][] {
  if (!Number.isInteger(correctAnswersPerUnlock) || correctAnswersPerUnlock <= 0) {
    throw new RangeError('correctAnswersPerUnlock debe ser un entero positivo.')
  }

  const progressById = new Map(progress.map((item) => [item.kanjiId, item]))
  const initialCatalog = catalog.slice(0, INITIAL_UNLOCKED_COUNT)
  const initialRoundCompleted = initialCatalog.every((kanji) => {
    const item = progressById.get(kanji.id)
    return item !== undefined && item.correctCount + item.incorrectCount > 0
  })
  if (!initialRoundCompleted) return initialCatalog

  const correctAnswers = progress.reduce((total, item) => total + item.correctCount, 0)
  const additionalUnlocked = Math.floor(correctAnswers / correctAnswersPerUnlock)
  const unlockedCount = Math.min(
    INITIAL_UNLOCKED_COUNT + additionalUnlocked,
    catalog.length,
  )

  return catalog.slice(0, unlockedCount)
}

/** Catálogo que consulta el progreso antes de exponer cada lote al motor. */
export function createProgressiveKanjiCatalog(
  progressRepository: ProgressRepository,
  catalog: readonly Kanji[] = allKanji,
) {
  return Object.freeze({
    async list() {
      return getUnlockedKanji(catalog, await progressRepository.getAll())
    },
    async getById(kanjiId: string) {
      return catalog.find((item) => item.id === kanjiId)
    },
  })
}
