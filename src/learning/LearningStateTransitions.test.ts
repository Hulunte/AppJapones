import { describe, expect, it } from 'vitest'
import {
  completeFirstExposure,
  recordCorrectAnswer,
  recordIncorrectAnswer,
  type LearningEvent,
  applyLearningEvent,
} from './LearningStateTransitions'
import { createInitialProgress, type KanjiProgress } from '../domain/progress/KanjiProgress'

function progress(state: KanjiProgress['state'], overrides: Partial<KanjiProgress> = {}): KanjiProgress {
  return {
    ...createInitialProgress('日'),
    state,
    ...overrides,
  }
}

describe('LearningStateTransitions', () => {
  it('pasa de new a kana al completar la primera exposición sin registrar una respuesta', () => {
    const initial = createInitialProgress('日')

    const result = completeFirstExposure(initial)

    expect(result).toMatchObject({
      state: 'kana',
      correctCount: 0,
      incorrectCount: 0,
      correctStreak: 0,
      incorrectStreak: 0,
    })
    expect(result).not.toBe(initial)
    expect(initial.state).toBe('new')
  })

  it('pasa de kana a no-kana después de dos aciertos consecutivos', () => {
    const firstAnswer = recordCorrectAnswer(progress('kana'))
    const result = recordCorrectAnswer(firstAnswer)

    expect(firstAnswer).toMatchObject({ state: 'kana', correctStreak: 1 })
    expect(result).toMatchObject({
      state: 'no-kana',
      correctCount: 2,
      correctStreak: 0,
    })
  })

  it('pasa de no-kana a review después de tres aciertos consecutivos en esa etapa', () => {
    const firstAnswer = recordCorrectAnswer(progress('no-kana'))
    const secondAnswer = recordCorrectAnswer(firstAnswer)
    const result = recordCorrectAnswer(secondAnswer)

    expect(firstAnswer).toMatchObject({ state: 'no-kana', correctStreak: 1 })
    expect(secondAnswer).toMatchObject({ state: 'no-kana', correctStreak: 2 })
    expect(result).toMatchObject({
      state: 'review',
      correctCount: 3,
      correctStreak: 0,
    })
  })

  it.each(['new', 'kana', 'no-kana', 'review'] as const)(
    'pasa de %s a kana después de un error',
    (state) => {
      const initial = progress(state, { correctStreak: 2, incorrectStreak: 1 })

      const result = recordIncorrectAnswer(initial)

      expect(result).toMatchObject({
        state: 'kana',
        correctCount: 0,
        incorrectCount: 1,
        correctStreak: 0,
        incorrectStreak: 2,
      })
      expect(result).not.toBe(initial)
      expect(initial).toMatchObject({ state, correctStreak: 2, incorrectStreak: 1 })
    },
  )

  it('mantiene el estado review tras un acierto adicional', () => {
    const result = recordCorrectAnswer(progress('review', { correctStreak: 3 }))

    expect(result).toMatchObject({ state: 'review', correctCount: 1, correctStreak: 4 })
  })

  it('expone los eventos de transición mediante una única API', () => {
    const events: readonly LearningEvent[] = [
      'first-exposure-completed',
      'correct-answer',
      'incorrect-answer',
    ]

    const afterExposure = applyLearningEvent(createInitialProgress('日'), events[0])
    const afterCorrectAnswer = applyLearningEvent(afterExposure, events[1])
    const afterIncorrectAnswer = applyLearningEvent(afterCorrectAnswer, events[2])

    expect(afterIncorrectAnswer.state).toBe('kana')
  })
})
