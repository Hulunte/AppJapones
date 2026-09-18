import type { Kanji } from '../domain/kanji/Kanji'
import type { KanjiProgress } from '../domain/progress/KanjiProgress'
import { scheduleReview, type ReviewResult } from './scheduleReview'
import {
  type SessionAnswer,
  type SessionSelection,
} from './sessionRepetition'
import { selectNextKanji } from './selectNextKanji'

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

/** Crea un motor de repasos sin estado y completamente determinista. */
export function createReviewEngine(): ReviewEngine {
  return Object.freeze({
    selectNext(
      kanji: readonly Kanji[],
      progress: readonly KanjiProgress[],
      selections: readonly SessionSelection[],
      answers: readonly SessionAnswer[],
      now: number,
    ): Kanji | undefined {
      return selectNextKanji(kanji, progress, now, selections, answers)
    },

    schedule(currentIntervalDays: number, result: ReviewResult): number {
      return scheduleReview(currentIntervalDays, result)
    },
  })
}
