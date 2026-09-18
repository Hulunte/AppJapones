import { describe, expect, it, vi } from 'vitest'
import { createInitialProgress, type KanjiProgress } from '../domain/progress/KanjiProgress'
import type { ProgressRepository } from '../data/repositories/ProgressRepository'
import { promoteToNoKana } from './promoteToNoKana'

function createRepository(progress: KanjiProgress | undefined): ProgressRepository {
  return {
    getAll: vi.fn(),
    get: vi.fn().mockResolvedValue(progress),
    save: vi.fn().mockResolvedValue(undefined),
  }
}

describe('promoteToNoKana', () => {
  it('promueve y persiste un progreso kana con dos aciertos consecutivos sin mutarlo', async () => {
    const initial: KanjiProgress = {
      ...createInitialProgress('日'),
      state: 'kana',
      correctCount: 5,
      incorrectCount: 2,
      correctStreak: 2,
      incorrectStreak: 1,
      lastReviewedAt: 100,
      nextReviewAt: 200,
    }
    const repository = createRepository(initial)

    const result = await promoteToNoKana('日', 1_700_000_000_000, repository)

    expect(result).toEqual({ ...initial, state: 'no-kana' })
    expect(result).not.toBe(initial)
    expect(initial).toEqual({
      ...createInitialProgress('日'),
      state: 'kana',
      correctCount: 5,
      incorrectCount: 2,
      correctStreak: 2,
      incorrectStreak: 1,
      lastReviewedAt: 100,
      nextReviewAt: 200,
    })
    expect(repository.get).toHaveBeenCalledWith('日')
    expect(repository.save).toHaveBeenCalledTimes(1)
    expect(repository.save).toHaveBeenCalledWith(result)
  })

  it.each(['new', 'no-kana', 'review'] as const)(
    'rechaza el estado %s sin guardar cambios',
    async (state) => {
      const repository = createRepository({
        ...createInitialProgress('月'),
        state,
        correctStreak: 2,
      })

      await expect(promoteToNoKana('月', 1_700_000_000_000, repository)).rejects.toThrow(
        'La promoción sin kana solo puede realizarse desde el estado kana.',
      )

      expect(repository.get).toHaveBeenCalledWith('月')
      expect(repository.save).not.toHaveBeenCalled()
    },
  )

  it('rechaza una racha de aciertos menor que dos sin guardar cambios', async () => {
    const repository = createRepository({
      ...createInitialProgress('火'),
      state: 'kana',
      correctStreak: 1,
    })

    await expect(promoteToNoKana('火', 1_700_000_000_000, repository)).rejects.toThrow(
      'La promoción sin kana requiere al menos dos aciertos consecutivos.',
    )

    expect(repository.get).toHaveBeenCalledWith('火')
    expect(repository.save).not.toHaveBeenCalled()
  })

  it('rechaza un kanji inexistente sin guardar cambios', async () => {
    const repository = createRepository(undefined)

    await expect(promoteToNoKana('水', 1_700_000_000_000, repository)).rejects.toThrow(
      'No existe progreso para el kanji indicado.',
    )

    expect(repository.get).toHaveBeenCalledWith('水')
    expect(repository.save).not.toHaveBeenCalled()
  })

  it('rechaza un kanjiId vacío sin invocar el repositorio', async () => {
    const repository = createRepository(undefined)

    await expect(promoteToNoKana('   ', 1_700_000_000_000, repository)).rejects.toThrow(
      'kanjiId debe ser un string no vacío.',
    )

    expect(repository.get).not.toHaveBeenCalled()
    expect(repository.save).not.toHaveBeenCalled()
  })
})
