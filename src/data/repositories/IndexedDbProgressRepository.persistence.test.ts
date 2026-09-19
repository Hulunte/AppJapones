import 'fake-indexeddb/auto'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createInitialProgress, type KanjiProgress } from '../../domain/progress/KanjiProgress'
import { IndexedDbProgressRepository } from './IndexedDbProgressRepository'

const databaseName = 'app-japones'
const databaseVersion = 1
const storeName = 'kanjiProgress'

describe('IndexedDbProgressRepository persistence', () => {
  beforeEach(async () => {
    await deleteDatabase()
    await createVersionOneDatabase()
  })

  afterEach(async () => {
    await deleteDatabase()
  })

  it.each([
    ['new', createInitialProgress('日')],
    ['kana', { ...createInitialProgress('月'), state: 'kana' as const, correctCount: 2, correctStreak: 2 }],
    [
      'no-kana',
      {
        ...createInitialProgress('火'),
        state: 'no-kana' as const,
        correctCount: 5,
        incorrectCount: 2,
        correctStreak: 1,
        incorrectStreak: 1,
      },
    ],
    [
      'review',
      {
        ...createInitialProgress('水'),
        state: 'review' as const,
        correctCount: 6,
        correctStreak: 3,
        lastReviewedAt: 1_725_000_123_456,
        nextReviewAt: 1_727_592_123_456,
      },
    ],
  ] satisfies readonly [string, KanjiProgress][])(
    'persiste exactamente el progreso en estado %s después de cerrar y reabrir IndexedDB',
    async (_state, progress) => {
      const firstRepository = new IndexedDbProgressRepository()

      await firstRepository.save(progress)
      await closeDatabaseConnection()

      const reopenedRepository = new IndexedDbProgressRepository()

      await expect(reopenedRepository.get(progress.kanjiId)).resolves.toEqual(progress)
    },
  )

  it('devuelve undefined para un progreso inexistente después de reabrir', async () => {
    await closeDatabaseConnection()

    await expect(new IndexedDbProgressRepository().get('不存在')).resolves.toBeUndefined()
  })

  it('conserva varios kanji en getAll() después de reabrir', async () => {
    const progress = [
      createInitialProgress('木'),
      { ...createInitialProgress('金'), state: 'kana' as const, correctCount: 1, correctStreak: 1 },
      { ...createInitialProgress('土'), state: 'no-kana' as const, correctCount: 4, incorrectCount: 2, correctStreak: 2 },
    ] satisfies KanjiProgress[]
    const firstRepository = new IndexedDbProgressRepository()

    for (const record of progress) {
      await firstRepository.save(record)
    }
    await closeDatabaseConnection()

    const persisted = await new IndexedDbProgressRepository().getAll()

    const sortByKanjiId = (items: readonly typeof progress[number][]) =>
      [...items].sort((a, b) => a.kanjiId.localeCompare(b.kanjiId))

    expect(sortByKanjiId(persisted)).toEqual(sortByKanjiId(progress))
  })

  it('reemplaza el progreso con el mismo kanjiId y conserva sus valores exactos tras reabrir', async () => {
    const original = createInitialProgress('人')
    const replacement: KanjiProgress = {
      ...original,
      state: 'review',
      correctCount: 9,
      incorrectCount: 3,
      correctStreak: 4,
      incorrectStreak: 2,
      lastReviewedAt: 1_725_111_222_333,
      nextReviewAt: 1_730_295_222_333,
    }
    const firstRepository = new IndexedDbProgressRepository()

    await firstRepository.save(original)
    await firstRepository.save(replacement)
    await closeDatabaseConnection()

    const reopenedRepository = new IndexedDbProgressRepository()

    await expect(reopenedRepository.get('人')).resolves.toEqual(replacement)
    await expect(reopenedRepository.getAll()).resolves.toEqual([replacement])
  })
})

async function createVersionOneDatabase(): Promise<void> {
  const database = await openDatabase(databaseVersion)

  expect(database.version).toBe(databaseVersion)
  expect(database.objectStoreNames.contains(storeName)).toBe(true)
  expect(database.transaction(storeName).objectStore(storeName).keyPath).toBe('kanjiId')
  database.close()
}

async function closeDatabaseConnection(): Promise<void> {
  const database = await openDatabase()
  database.close()
}

function openDatabase(version?: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = version === undefined ? indexedDB.open(databaseName) : indexedDB.open(databaseName, version)

    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(storeName)) {
        request.result.createObjectStore(storeName, { keyPath: 'kanjiId' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function deleteDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(databaseName)

    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error(`No se pudo borrar la base ${databaseName}.`))
  })
}
