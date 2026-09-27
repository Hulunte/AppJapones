import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyGameStats } from './GameRepository'
import { IndexedDbGameRepository } from './IndexedDbGameRepository'

describe('IndexedDbGameRepository', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() })
  })

  it('parte de estadísticas vacías y persiste resultados al reabrir', async () => {
    const repository = new IndexedDbGameRepository()
    await expect(repository.getStats()).resolves.toEqual(emptyGameStats)
    await repository.saveStats({ highScore: 900, gamesPlayed: 1, totalHits: 8, totalMisses: 3, maxCombo: 5 })
    await expect(new IndexedDbGameRepository().getStats()).resolves.toEqual({
      highScore: 900, gamesPlayed: 1, totalHits: 8, totalMisses: 3, maxCombo: 5,
    })
  })

  it('registra compuestos sin duplicarlos y sin alterar estadísticas', async () => {
    const repository = new IndexedDbGameRepository()
    await repository.markCompoundPracticed('jmdict-1')
    await repository.markCompoundPracticed('jmdict-1')
    await repository.markCompoundPracticed('jmdict-2')
    await expect(repository.getPracticedCompoundIds()).resolves.toEqual(['jmdict-1', 'jmdict-2'])
    await expect(repository.getStats()).resolves.toEqual(emptyGameStats)
  })
})
