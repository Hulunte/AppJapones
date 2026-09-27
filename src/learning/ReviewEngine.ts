import type { Kanji } from '../domain/kanji/Kanji'
import type { KanjiProgress } from '../domain/progress/KanjiProgress'
import { scheduleReview, type ReviewResult } from './scheduleReview'
import {
  createSessionRandomSource,
  createWeightedPracticeRound,
  type RandomSource,
} from './selectNextKanji'
import {
  filterUnnecessaryRepetitions,
  type SessionAnswer,
  type SessionSelection,
} from './sessionRepetition'

export interface ReviewEngine {
  selectNext(
    kanji: readonly Kanji[],
    progress: readonly KanjiProgress[],
    selections: readonly SessionSelection[],
    answers: readonly SessionAnswer[],
    now: number,
  ): Kanji | undefined

  schedule(currentIntervalDays: number, result: ReviewResult): number
}

/** Crea un motor que conserva una cola completa por vuelta de estudio. */
export function createReviewEngine(
  randomSource: RandomSource = createSessionRandomSource(),
): ReviewEngine {
  let pendingRound: string[] = []
  let catalogSignature = ''

  return Object.freeze({
    selectNext(
      kanji: readonly Kanji[],
      progress: readonly KanjiProgress[],
      selections: readonly SessionSelection[],
      answers: readonly SessionAnswer[],
      now: number,
    ): Kanji | undefined {
      filterUnnecessaryRepetitions([], selections, answers, now)
      if (kanji.length === 0) {
        pendingRound = []
        catalogSignature = ''
        return undefined
      }

      const itemsById = new Map(kanji.map((item) => [item.id, item]))
      const currentSignature = [...itemsById.keys()].sort().join('\u0000')
      if (catalogSignature !== currentSignature) {
        pendingRound = []
        catalogSignature = currentSignature
      }

      pendingRound = pendingRound.filter((id) => itemsById.has(id))
      if (pendingRound.length === 0) {
        pendingRound = createWeightedPracticeRound(kanji, progress, now, randomSource)
          .map((item) => item.id)
      }

      const queuedCandidates = pendingRound
        .map((id) => itemsById.get(id))
        .filter((item): item is Kanji => item !== undefined)
      const filtered = filterUnnecessaryRepetitions(
        queuedCandidates,
        selections,
        answers,
        now,
      )
      const selected = filtered[0] ?? queuedCandidates[0]
      if (selected !== undefined) {
        pendingRound = pendingRound.filter((id) => id !== selected.id)
      }
      return selected
    },

    schedule(currentIntervalDays: number, result: ReviewResult): number {
      return scheduleReview(currentIntervalDays, result)
    },
  })
}
