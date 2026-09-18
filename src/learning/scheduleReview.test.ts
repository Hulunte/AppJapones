import { describe, expect, it } from 'vitest'
import { createInitialProgress } from '../domain/progress/KanjiProgress'
import { scheduleReview } from './scheduleReview'

describe('scheduleReview', () => {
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
})
