import { describe, expect, it } from 'vitest'
import { Kanji } from '../domain/kanji/Kanji'
import { createInitialProgress } from '../domain/progress/KanjiProgress'
import { getStudyAvailability } from './App'

const kanji = [
  new Kanji({
    id: 'nichi', character: '日', targetReading: { kana: 'ひ', romaji: 'hi', acceptedEquivalents: [] },
    meaningEs: { text: 'día' }, learningOrder: 1, priority: 50,
  }),
  new Kanji({
    id: 'tsuki', character: '月', targetReading: { kana: 'つき', romaji: 'tsuki', acceptedEquivalents: [] },
    meaningEs: { text: 'luna' }, learningOrder: 2, priority: 50,
  }),
]

describe('getStudyAvailability', () => {
  it('permite empezar si hay kanji nuevos o repasos vencidos', () => {
    expect(getStudyAvailability(kanji, [], 1_000)).toEqual({ hasExercise: true, nextReviewAt: null })

    const dueProgress = {
      ...createInitialProgress(kanji[0]!.id),
      state: 'kana' as const,
      lastReviewedAt: 1,
      nextReviewAt: 900,
    }
    expect(getStudyAvailability([kanji[0]!], [dueProgress], 1_000)).toEqual({
      hasExercise: true,
      nextReviewAt: null,
    })
  })

  it('permite continuar practicando aunque el siguiente repaso programado sea futuro', () => {
    const futureReviewAt = 5_000
    const progress = kanji.map((item, index) => ({
      ...createInitialProgress(item.id),
      state: 'kana' as const,
      lastReviewedAt: 500,
      nextReviewAt: futureReviewAt + index * 1_000,
    }))

    expect(getStudyAvailability(kanji, progress, 1_000)).toEqual({
      hasExercise: true,
      nextReviewAt: null,
    })
  })
})
