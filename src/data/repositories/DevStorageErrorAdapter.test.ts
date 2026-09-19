import { describe, expect, it, vi } from 'vitest'
import { createAnswerRecord } from '../../domain/answers/AnswerRecord'
import { createInitialProgress } from '../../domain/progress/KanjiProgress'
import { IndexedDbStudyRepository } from './IndexedDbStudyRepository'
import { DevStorageErrorAdapter } from './DevStorageErrorAdapter'

const answer = createAnswerRecord({
  id: 'answer-1',
  kanjiId: 'kanji-u65e5',
  submittedAnswer: 'hi',
  isCorrect: true,
  answeredAt: 1_700_000_000_000,
  learningState: 'kana',
})

describe('DevStorageErrorAdapter', () => {
  it('rechaza cada intento activo con QuotaExceededError sin delegar la escritura', async () => {
    const repository = createRepository()
    const adapter = new DevStorageErrorAdapter(
      repository,
      () => 'http://127.0.0.1:5173/?simulateStorageError=1',
    )

    const firstAttempt = adapter.saveAnswerAndProgress(answer, createInitialProgress(answer.kanjiId))
    const retry = adapter.saveAnswerAndProgress(answer, createInitialProgress(answer.kanjiId))

    await expect(firstAttempt).rejects.toMatchObject({ name: 'QuotaExceededError' })
    await expect(retry).rejects.toMatchObject({ name: 'QuotaExceededError' })
    expect(repository.saveAnswerAndProgress).not.toHaveBeenCalled()
  })

  it('delega normalmente al retirar el parámetro', async () => {
    const repository = createRepository()
    const adapter = new DevStorageErrorAdapter(repository, () => 'http://127.0.0.1:5173/')

    await adapter.saveAnswerAndProgress(answer, createInitialProgress(answer.kanjiId))

    expect(repository.saveAnswerAndProgress).toHaveBeenCalledOnce()
  })
})

function createRepository(): IndexedDbStudyRepository {
  return {
    append: vi.fn(),
    getAll: vi.fn(),
    saveAnswerAndProgress: vi.fn(),
  } as unknown as IndexedDbStudyRepository
}
