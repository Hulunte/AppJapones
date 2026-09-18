import { describe, expect, it } from 'vitest'
import {
  createInitialProgress,
  deserializeProgress,
  serializeProgress,
  type KanjiProgress,
} from './KanjiProgress'

const reviewedProgress: KanjiProgress = {
  kanjiId: '日',
  state: 'review',
  correctCount: 4,
  incorrectCount: 1,
  correctStreak: 3,
  incorrectStreak: 0,
  lastReviewedAt: 1_700_000_000_000,
  nextReviewAt: 1_700_086_400_000,
}

describe('KanjiProgress', () => {
  it('crea el progreso inicial con todos los valores requeridos', () => {
    expect(createInitialProgress('日')).toEqual({
      kanjiId: '日',
      state: 'new',
      correctCount: 0,
      incorrectCount: 0,
      correctStreak: 0,
      incorrectStreak: 0,
      lastReviewedAt: null,
      nextReviewAt: null,
    })
  })

  it.each([
    { ...reviewedProgress, kanjiId: '' },
    { ...reviewedProgress, kanjiId: '   ' },
    { ...reviewedProgress, correctCount: -1 },
    { ...reviewedProgress, correctCount: 1.5 },
    { ...reviewedProgress, incorrectCount: -1 },
    { ...reviewedProgress, correctStreak: -1 },
    { ...reviewedProgress, correctStreak: 1.5 },
    { ...reviewedProgress, incorrectStreak: -1 },
    { ...reviewedProgress, lastReviewedAt: 'ayer' },
    { ...reviewedProgress, nextReviewAt: 1.5 },
    { ...reviewedProgress, nextReviewAt: 1_699_999_999_999 },
  ])('rechaza campos inválidos: %o', (progress) => {
    expect(() => deserializeProgress(progress)).toThrow()
  })

  it('serializa y deserializa sin perder información', () => {
    const serialized = serializeProgress(reviewedProgress)
    const restored = deserializeProgress(serialized)

    expect(serialized).toEqual(reviewedProgress)
    expect(restored).toEqual(reviewedProgress)
    expect(restored).not.toBe(reviewedProgress)
  })

  it('devuelve objetos nuevos y no modifica el progreso recibido', () => {
    const original = { ...reviewedProgress }
    const serialized = serializeProgress(reviewedProgress) as KanjiProgress
    const restored = deserializeProgress(serialized)

    expect(reviewedProgress).toEqual(original)
    expect(serialized).not.toBe(reviewedProgress)
    expect(restored).not.toBe(serialized)
    expect(Object.isFrozen(serialized)).toBe(true)
    expect(Object.isFrozen(restored)).toBe(true)
  })
})
