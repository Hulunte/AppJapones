import { describe, expect, it } from 'vitest'
import { createAnswerRecord } from '../../domain/answers/AnswerRecord'
import { createInitialProgress } from '../../domain/progress/KanjiProgress'
import type { AnswerHistoryRepository } from './AnswerHistoryRepository'
import { IndexedDbStudyRepository } from './IndexedDbStudyRepository'

const answer = createAnswerRecord({
  id: 'answer-1',
  kanjiId: '日',
  submittedAnswer: ' nichi ',
  isCorrect: true,
  answeredAt: 1_700_000_000_000,
  learningState: 'kana',
})

describe('IndexedDbStudyRepository', () => {
  it('implementa AnswerHistoryRepository y agrega un registro válido por id', async () => {
    const database = createIndexedDb()
    const repository: AnswerHistoryRepository = new IndexedDbStudyRepository(database.factory as IDBFactory)

    await repository.append(answer)

    expect(database.answerHistory.get(answer.id)).toEqual({ ...answer })
  })

  it('escribe la respuesta y el progreso dentro de una única transacción', async () => {
    const database = createIndexedDb()
    const repository = new IndexedDbStudyRepository(database.factory as IDBFactory)
    const progress = { ...createInitialProgress('日'), state: 'kana' as const, correctCount: 1 }

    await repository.saveAnswerAndProgress(answer, progress)

    expect(database.answerHistory.get(answer.id)).toEqual({ ...answer })
    expect(database.kanjiProgress.get(progress.kanjiId)).toEqual(progress)
  })

  it('revierte ambas escrituras si falla el guardado del progreso', async () => {
    const database = createIndexedDb('kanjiProgress')
    const repository = new IndexedDbStudyRepository(database.factory as IDBFactory)

    await expect(repository.saveAnswerAndProgress(answer, createInitialProgress('日'))).rejects.toThrow()

    expect(database.answerHistory).toEqual(new Map())
    expect(database.kanjiProgress).toEqual(new Map())
  })

  it('rechaza un id duplicado sin reemplazar el registro existente', async () => {
    const database = createIndexedDb()
    const repository = new IndexedDbStudyRepository(database.factory as IDBFactory)

    await repository.append(answer)
    await expect(repository.append({ ...answer, submittedAnswer: 'otro' })).rejects.toThrow()

    expect(database.answerHistory.get(answer.id)).toEqual({ ...answer })
  })

  it('propaga un fallo de lectura de getAll para que la interfaz pueda recuperarse', async () => {
    const database = createIndexedDb('answerHistory')
    const repository = new IndexedDbStudyRepository(database.factory as IDBFactory)

    await expect(repository.getAll()).rejects.toThrow('Falló la escritura.')
  })
})

function createIndexedDb(failingStore?: string): {
  factory: unknown
  answerHistory: Map<string, unknown>
  kanjiProgress: Map<string, unknown>
} {
  const answerHistory = new Map<string, unknown>()
  const kanjiProgress = new Map<string, unknown>()
  const stores = new Set<string>()

  const factory = {
    open: () => {
      const request: {
        result?: unknown
        error?: DOMException | null
        onsuccess?: () => void
        onerror?: () => void
        onupgradeneeded?: () => void
      } = {}
      const database = {
        objectStoreNames: { contains: (name: string) => stores.has(name) },
        createObjectStore: (name: string) => stores.add(name),
        close: () => undefined,
        transaction: (names: string | string[]) => createTransaction(names, answerHistory, kanjiProgress, failingStore),
      }

      queueMicrotask(() => {
        request.result = database
        if (stores.size === 0) {
          request.onupgradeneeded?.()
        }
        request.onsuccess?.()
      })
      return request
    },
  }

  return { factory, answerHistory, kanjiProgress }
}

function createTransaction(
  names: string | string[],
  answerHistory: Map<string, unknown>,
  kanjiProgress: Map<string, unknown>,
  failingStore?: string,
): unknown {
  const selectedStores = typeof names === 'string' ? [names] : names
  const stagedAnswers = new Map(answerHistory)
  const stagedProgress = new Map(kanjiProgress)
  let aborted = false
  let completed = false
  const transaction: {
    oncomplete?: () => void
    onerror?: () => void
    onabort?: () => void
    error?: DOMException | null
    objectStore?: (name: string) => unknown
    abort: () => void
  } = {
    abort: () => {
      if (!aborted && !completed) {
        aborted = true
        queueMicrotask(() => transaction.onabort?.())
      }
    },
  }

  setTimeout(() => {
    if (aborted) return
    completed = true
    answerHistory.clear()
    stagedAnswers.forEach((value, key) => answerHistory.set(key, value))
    kanjiProgress.clear()
    stagedProgress.forEach((value, key) => kanjiProgress.set(key, value))
    transaction.oncomplete?.()
  }, 0)

  const request = (operation: () => unknown, store: string) => {
    const result: { result?: unknown; error?: DOMException | null; onsuccess?: () => void; onerror?: () => void } = {}
    queueMicrotask(() => {
      if (aborted || store === failingStore) {
        result.error = new DOMException('Falló la escritura.', 'ConstraintError')
        result.onerror?.()
        transaction.abort()
        return
      }
      try {
        result.result = operation()
        result.onsuccess?.()
      } catch (error) {
        result.error = error as DOMException
        result.onerror?.()
        transaction.abort()
      }
    })
    return result
  }

  transaction.objectStore = (name: string) => {
    if (!selectedStores.includes(name)) throw new DOMException('Store no incluido.', 'NotFoundError')
    if (name === 'answerHistory') {
      return {
        getAll: () => request(() => [...stagedAnswers.values()], name),
        add: (value: { id: string }) => request(() => {
          if (stagedAnswers.has(value.id)) throw new DOMException('Id duplicado.', 'ConstraintError')
          stagedAnswers.set(value.id, { ...value })
          return value.id
        }, name),
      }
    }
    return {
      put: (value: { kanjiId: string }) => request(() => {
        stagedProgress.set(value.kanjiId, { ...value })
        return value.kanjiId
      }, name),
    }
  }

  return transaction
}
