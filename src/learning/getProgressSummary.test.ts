import { describe, expect, it, vi } from 'vitest'
import type { AnswerHistoryRepository } from '../data/repositories/AnswerHistoryRepository'
import type { ProgressRepository } from '../data/repositories/ProgressRepository'
import type { KanjiProgress } from '../domain/progress/KanjiProgress'
import { getProgressSummary } from './getProgressSummary'

const now = 1_700_000_000_000

function progress(overrides: Partial<KanjiProgress> = {}): KanjiProgress {
  return {
    kanjiId: 'nichi', state: 'new', correctCount: 0, incorrectCount: 0,
    correctStreak: 0, incorrectStreak: 0, lastReviewedAt: null, nextReviewAt: null,
    ...overrides,
  }
}

function repositories(progresses: readonly KanjiProgress[] = []) {
  const progressRepository: ProgressRepository = {
    getAll: vi.fn().mockResolvedValue(progresses), get: vi.fn(), save: vi.fn(),
  }
  const answerHistoryRepository: AnswerHistoryRepository = {
    append: vi.fn(), getAll: vi.fn().mockResolvedValue([]),
  }
  return { progressRepository, answerHistoryRepository }
}

describe('getProgressSummary', () => {
  it('devuelve ceros para colecciones vacías y consulta ambos repositorios', async () => {
    const { progressRepository, answerHistoryRepository } = repositories()

    await expect(getProgressSummary(progressRepository, answerHistoryRepository, now)).resolves.toEqual({
      masteredCount: 0, learningCount: 0, pendingReviewsCount: 0, totalErrors: 0,
    })
    expect(progressRepository.getAll).toHaveBeenCalledOnce()
    expect(answerHistoryRepository.getAll).toHaveBeenCalledOnce()
  })

  it('cuenta cada estado de aprendizaje y los kanji dominados', async () => {
    const data = [
      progress({ kanjiId: 'new', state: 'new' }),
      progress({ kanjiId: 'kana', state: 'kana' }),
      progress({ kanjiId: 'no-kana', state: 'no-kana' }),
      progress({ kanjiId: 'review', state: 'review' }),
    ]
    const { progressRepository, answerHistoryRepository } = repositories(data)

    await expect(getProgressSummary(progressRepository, answerHistoryRepository, now)).resolves.toMatchObject({
      masteredCount: 1, learningCount: 3,
    })
  })

  it('cuenta sólo los repasos pendientes y suma errores sólo desde el progreso', async () => {
    const data = [
      progress({ kanjiId: 'due', state: 'review', nextReviewAt: now, incorrectCount: 2 }),
      progress({ kanjiId: 'past', nextReviewAt: now - 1, incorrectCount: 3 }),
      progress({ kanjiId: 'future', nextReviewAt: now + 1, incorrectCount: 4 }),
      progress({ kanjiId: 'none', nextReviewAt: null, incorrectCount: 5 }),
    ]
    const { progressRepository, answerHistoryRepository } = repositories(data)
    vi.mocked(answerHistoryRepository.getAll).mockResolvedValue([{ isCorrect: false }] as never)
    const before = structuredClone(data)

    await expect(getProgressSummary(progressRepository, answerHistoryRepository, now)).resolves.toMatchObject({
      pendingReviewsCount: 2, totalErrors: 14,
    })
    expect(data).toEqual(before)
  })

  it.each([Number.NaN, Number.POSITIVE_INFINITY, 1.5])('rechaza now inválido: %s', async (invalidNow) => {
    const { progressRepository, answerHistoryRepository } = repositories()

    await expect(getProgressSummary(progressRepository, answerHistoryRepository, invalidNow)).rejects.toThrow(TypeError)
    expect(progressRepository.getAll).not.toHaveBeenCalled()
    expect(answerHistoryRepository.getAll).not.toHaveBeenCalled()
  })
})
