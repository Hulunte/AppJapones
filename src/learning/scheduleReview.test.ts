import { describe, expect, it } from 'vitest'
import { createInitialProgress } from '../domain/progress/KanjiProgress'
import { scheduleReview } from './scheduleReview'

describe('scheduleReview', () => {
  it('aumenta el intervalo de forma progresiva tras una secuencia de aciertos', () => {
    const day = 24 * 60 * 60 * 1000
    let now = 1_700_000_000_000
    let progress: ReturnType<typeof createInitialProgress> = {
      ...createInitialProgress('日'),
      lastReviewedAt: now - day,
      nextReviewAt: now,
    }

    const intervals: number[] = []

    for (let index = 0; index < 5; index += 1) {
      progress = scheduleReview(progress, true, now)
      intervals.push(progress.nextReviewAt! - progress.lastReviewedAt!)
      now = progress.nextReviewAt!
    }

    expect(intervals).toEqual([2 * day, 4 * day, 8 * day, 16 * day, 30 * day])
    expect(intervals).toEqual([...intervals].sort((first, second) => first - second))
  })

  it('programa un intervalo menor después de un error que después de un acierto', () => {
    const day = 24 * 60 * 60 * 1000
    const now = 1_700_000_000_000
    const progress = {
      ...createInitialProgress('日'),
      lastReviewedAt: now - 3 * day,
      nextReviewAt: now,
    }

    const afterCorrect = scheduleReview(progress, true, now)
    const afterIncorrect = scheduleReview(progress, false, now)

    const correctInterval = afterCorrect.nextReviewAt! - afterCorrect.lastReviewedAt!
    const incorrectInterval = afterIncorrect.nextReviewAt! - afterIncorrect.lastReviewedAt!

    expect(correctInterval).toBe(6 * day)
    expect(incorrectInterval).toBe(day)
    expect(incorrectInterval).toBeLessThan(correctInterval)
  })

  it('duplica intervalos en días y los limita exactamente a treinta días', () => {
    expect(scheduleReview(15, 'correct')).toBe(30)
    expect(scheduleReview(30, 'correct')).toBe(30)
    expect(scheduleReview(30, 'incorrect')).toBe(1)
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'rechaza un intervalo actual inválido: %s',
    (interval) => {
      expect(() => scheduleReview(interval, 'correct')).toThrow(RangeError)
    },
  )

  it('rechaza un resultado inválido y un timestamp inválido en la API compatible', () => {
    expect(() => scheduleReview(1, 'other' as never)).toThrow(TypeError)
    expect(() => scheduleReview(createInitialProgress('日'), true, 0)).toThrow(TypeError)
  })
})
