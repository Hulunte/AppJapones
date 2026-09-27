import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import { createKanaProgress, recordKanaAnswer } from '../../domain/kana/KanaProgress'
import { IndexedDbKanaProgressRepository } from './IndexedDbKanaProgressRepository'

describe('IndexedDbKanaProgressRepository', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() })
  })

  it('persiste el progreso al reabrir y separa ambos silabarios', async () => {
    const repository = new IndexedDbKanaProgressRepository()
    const hiragana = recordKanaAnswer(createKanaProgress('hiragana-a', 'hiragana'), true, 10)
    const katakana = createKanaProgress('katakana-a', 'katakana')
    await repository.save(hiragana)
    await repository.save(katakana)

    await expect(new IndexedDbKanaProgressRepository().getAll('hiragana')).resolves.toEqual([hiragana])
    await expect(new IndexedDbKanaProgressRepository().getAll('katakana')).resolves.toEqual([katakana])
  })

  it('reemplaza el registro del mismo carácter', async () => {
    const repository = new IndexedDbKanaProgressRepository()
    const initial = createKanaProgress('hiragana-a', 'hiragana')
    await repository.save(initial)
    await repository.save(recordKanaAnswer(initial, false, 20))
    await expect(repository.getAll('hiragana')).resolves.toMatchObject([{ incorrectCount: 1, lastPracticedAt: 20 }])
  })
})
