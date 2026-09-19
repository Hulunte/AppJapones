import { describe, expect, it } from 'vitest'
import { createInitialProgress, type KanjiProgress } from '../../domain/progress/KanjiProgress'
import { IndexedDbProgressRepository } from './IndexedDbProgressRepository'
import type { ProgressRepository } from './ProgressRepository'

describe('IndexedDbProgressRepository', () => {
  it('coincide con el contrato ProgressRepository', () => {
    const repository: ProgressRepository = new IndexedDbProgressRepository(createIndexedDb() as IDBFactory)

    expect(repository).toBeInstanceOf(IndexedDbProgressRepository)
  })

  it('devuelve un arreglo de solo lectura cuando el store está vacío', async () => {
    const repository = new IndexedDbProgressRepository(createIndexedDb() as IDBFactory)

    const progress = await repository.getAll()

    expect(progress).toEqual([])
    expect(Object.isFrozen(progress)).toBe(true)
  })

  it('devuelve varios registros persistidos', async () => {
    const repository = new IndexedDbProgressRepository(createIndexedDb() as IDBFactory)
    const first = createInitialProgress('日')
    const second: KanjiProgress = { ...createInitialProgress('月'), state: 'kana', correctCount: 1 }

    await repository.save(first)
    await repository.save(second)

    expect(await repository.getAll()).toEqual([first, second])
  })

  it('obtiene un registro existente', async () => {
    const repository = new IndexedDbProgressRepository(createIndexedDb() as IDBFactory)
    const progress: KanjiProgress = { ...createInitialProgress('火'), state: 'review', lastReviewedAt: 100, nextReviewAt: 200 }

    await repository.save(progress)

    expect(await repository.get('火')).toEqual(progress)
  })

  it('devuelve undefined para un registro inexistente', async () => {
    const repository = new IndexedDbProgressRepository(createIndexedDb() as IDBFactory)

    await expect(repository.get('inexistente')).resolves.toBeUndefined()
  })

  it('guarda, reemplaza por kanjiId y no muta el objeto recibido', async () => {
    const repository = new IndexedDbProgressRepository(createIndexedDb() as IDBFactory)
    const original = createInitialProgress('水')
    const replacement: KanjiProgress = { ...original, state: 'kana', correctCount: 1, correctStreak: 1 }

    await repository.save(original)
    await repository.save(replacement)

    expect(original).toEqual(createInitialProgress('水'))
    expect(await repository.get('水')).toEqual(replacement)
    expect((await repository.getAll())).toHaveLength(1)
  })

  it.each(['open', 'get', 'getAll', 'put'] as const)('propaga de forma controlable un fallo de %s', async (operation) => {
    const repository = new IndexedDbProgressRepository(createFailingIndexedDb(operation) as IDBFactory)

    const result = operation === 'get'
      ? repository.get('日')
      : operation === 'getAll' || operation === 'open'
        ? repository.getAll()
        : repository.save(createInitialProgress('日'))

    await expect(result).rejects.toThrow('fallo interno sensible')
  })
})

function createFailingIndexedDb(operation: 'open' | 'get' | 'getAll' | 'put'): unknown {
  return {
    open: () => {
      const openRequest: { result?: unknown; error?: DOMException; onsuccess?: () => void; onerror?: () => void } = {}
      const database = {
        objectStoreNames: { contains: () => true },
        close: () => undefined,
        transaction: () => ({
          objectStore: () => ({
            get: () => failingRequest(operation === 'get'),
            getAll: () => failingRequest(operation === 'getAll'),
            put: () => failingRequest(operation === 'put'),
          }),
        }),
      }
      queueMicrotask(() => {
        if (operation === 'open') {
          openRequest.error = new DOMException('fallo interno sensible')
          openRequest.onerror?.()
          return
        }
        openRequest.result = database
        openRequest.onsuccess?.()
      })
      return openRequest
    },
  }
}

function failingRequest(shouldFail: boolean): unknown {
  const request: { result?: unknown; error?: DOMException; onsuccess?: () => void; onerror?: () => void } = {}
  queueMicrotask(() => {
    if (shouldFail) {
      request.error = new DOMException('fallo interno sensible')
      request.onerror?.()
    } else {
      request.result = undefined
      request.onsuccess?.()
    }
  })
  return request
}

function createIndexedDb(): unknown {
  const records = new Map<string, unknown>()
  let upgraded = false

  return {
    open: () => {
      const request: { result?: unknown; error?: DOMException | null; onsuccess?: () => void; onerror?: () => void; onupgradeneeded?: () => void } = {}
      const database = {
        objectStoreNames: { contains: () => upgraded },
        createObjectStore: () => undefined,
        close: () => undefined,
        transaction: () => createTransaction(records),
      }

      queueMicrotask(() => {
        request.result = database
        if (!upgraded) {
          upgraded = true
          request.onupgradeneeded?.()
        }
        request.onsuccess?.()
      })

      return request
    },
  }
}

function createTransaction(records: Map<string, unknown>): unknown {
  const transaction: { oncomplete?: () => void; onerror?: () => void; onabort?: () => void; error?: DOMException | null; objectStore?: () => unknown } = {}

  const complete = () => queueMicrotask(() => transaction.oncomplete?.())
  const request = (value: unknown) => {
    const result: { result?: unknown; error?: DOMException | null; onsuccess?: () => void; onerror?: () => void } = {}
    queueMicrotask(() => {
      result.result = value
      result.onsuccess?.()
      complete()
    })
    return result
  }

  transaction.objectStore = () => ({
    getAll: () => request([...records.values()].map((value) => ({ ...(value as object) }))),
    get: (key: string) => request(records.has(key) ? { ...(records.get(key) as object) } : undefined),
    put: (value: KanjiProgress) => {
      records.set(value.kanjiId, { ...value })
      return request(value.kanjiId)
    },
  })

  return transaction
}
