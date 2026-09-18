import { describe, expect, it, vi } from 'vitest'
import { createInitialProgress, type KanjiProgress } from '../domain/progress/KanjiProgress'
import type { ProgressRepository } from '../data/repositories/ProgressRepository'
import { startFirstExposure } from './startFirstExposure'

function createRepository(progress: KanjiProgress | undefined): ProgressRepository {
  return {
    getAll: vi.fn(),
    get: vi.fn().mockResolvedValue(progress),
    save: vi.fn().mockResolvedValue(undefined),
  }
}

describe('startFirstExposure', () => {
  it('crea y guarda el progreso inicial de un kanji inexistente en estado kana', async () => {
    const repository = createRepository(undefined)

    const result = await startFirstExposure('日', 1_700_000_000_000, repository)

    expect(repository.get).toHaveBeenCalledWith('日')
    expect(result).toEqual({
      ...createInitialProgress('日'),
      state: 'kana',
    })
    expect(repository.save).toHaveBeenCalledWith(result)
  })

  it('transiciona de new a kana sin modificar contadores, rachas ni timestamps', async () => {
    const initial = {
      ...createInitialProgress('月'),
      correctCount: 3,
      incorrectCount: 2,
      correctStreak: 1,
      incorrectStreak: 2,
      lastReviewedAt: 100,
      nextReviewAt: 200,
    }
    const repository = createRepository(initial)

    const result = await startFirstExposure('月', 1_700_000_000_000, repository)

    expect(result).toEqual({
      ...initial,
      state: 'kana',
      lastReviewedAt: null,
      nextReviewAt: null,
    })
    expect(initial).toEqual({
      ...createInitialProgress('月'),
      correctCount: 3,
      incorrectCount: 2,
      correctStreak: 1,
      incorrectStreak: 2,
      lastReviewedAt: 100,
      nextReviewAt: 200,
    })
    expect(repository.save).toHaveBeenCalledTimes(1)
    expect(repository.save).toHaveBeenCalledWith(result)
  })

  it.each(['kana', 'no-kana', 'review'] as const)(
    'rechaza el estado ya iniciado %s sin guardar cambios',
    async (state) => {
      const repository = createRepository({ ...createInitialProgress('火'), state })

      await expect(startFirstExposure('火', 1_700_000_000_000, repository)).rejects.toThrow(
        'La primera exposición solo puede iniciarse para un kanji nuevo.',
      )

      expect(repository.get).toHaveBeenCalledWith('火')
      expect(repository.save).not.toHaveBeenCalled()
    },
  )

  it('rechaza un kanjiId vacío sin invocar el repositorio', async () => {
    const repository = createRepository(undefined)

    await expect(startFirstExposure('   ', 1_700_000_000_000, repository)).rejects.toThrow(
      'kanjiId debe ser un string no vacío.',
    )

    expect(repository.get).not.toHaveBeenCalled()
    expect(repository.save).not.toHaveBeenCalled()
  })
})
