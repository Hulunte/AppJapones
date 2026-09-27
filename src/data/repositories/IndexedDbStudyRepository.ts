import {
  deserializeAnswerRecord,
  serializeAnswerRecord,
  type AnswerRecord,
} from '../../domain/answers/AnswerRecord'
import { serializeProgress, type KanjiProgress } from '../../domain/progress/KanjiProgress'
import type { AnswerHistoryRepository } from './AnswerHistoryRepository'

const databaseName = 'app-japones'
const databaseVersion = 4
const answerHistoryStore = 'answerHistory'
const progressStore = 'kanjiProgress'
const appSettingsStore = 'appSettings'
const gameProgressStore = 'gameProgress'

export class IndexedDbStudyRepository implements AnswerHistoryRepository {
  public constructor(private readonly indexedDb: IDBFactory = globalThis.indexedDB) {}

  public async append(record: AnswerRecord): Promise<void> {
    const answer = deserializeAnswerRecord(record)
    const database = await this.openDatabase()
    try {
      const transaction = database.transaction(answerHistoryStore, 'readwrite')
      const completion = transactionComplete(transaction)
      try {
        await requestResult(transaction.objectStore(answerHistoryStore).add(serializeAnswerRecord(answer)))
        await completion
      } catch (error) {
        try {
          transaction.abort()
        } catch {
          // La transacción puede haber sido abortada automáticamente por IndexedDB.
        }
        await completion.catch(() => undefined)
        throw error
      }
    } finally {
      database.close()
    }
  }

  public async getAll(): Promise<readonly AnswerRecord[]> {
    const database = await this.openDatabase()
    try {
      const transaction = database.transaction(answerHistoryStore, 'readonly')
      const values = await requestResult(transaction.objectStore(answerHistoryStore).getAll())
      await transactionComplete(transaction)

      return Object.freeze(values.map(deserializeAnswerRecord))
    } finally {
      database.close()
    }
  }

  public async saveAnswerAndProgress(record: AnswerRecord, progress: KanjiProgress): Promise<void> {
    const answer = deserializeAnswerRecord(record)
    const serializedProgress = serializeProgress(progress)
    const database = await this.openDatabase()
    try {
      const transaction = database.transaction([answerHistoryStore, progressStore], 'readwrite')
      const completion = transactionComplete(transaction)

      try {
        await requestResult(transaction.objectStore(answerHistoryStore).add(serializeAnswerRecord(answer)))
        await requestResult(transaction.objectStore(progressStore).put(serializedProgress))
        await completion
      } catch (error) {
        try {
          transaction.abort()
        } catch {
          // La transacción puede haber sido abortada automáticamente por IndexedDB.
        }
        await completion.catch(() => undefined)
        throw error
      }
    } finally {
      database.close()
    }
  }

  private openDatabase(): Promise<IDBDatabase> {
    if (!this.indexedDb) {
      return Promise.reject(new Error('IndexedDB no está disponible.'))
    }

    return new Promise((resolve, reject) => {
      const request = this.indexedDb.open(databaseName, databaseVersion)
      request.onupgradeneeded = () => {
        const database = request.result
        if (!database.objectStoreNames.contains(answerHistoryStore)) {
          database.createObjectStore(answerHistoryStore, { keyPath: 'id' })
        }
        if (!database.objectStoreNames.contains(progressStore)) {
          database.createObjectStore(progressStore, { keyPath: 'kanjiId' })
        }
        if (!database.objectStoreNames.contains(appSettingsStore)) {
          database.createObjectStore(appSettingsStore)
        }
        if (!database.objectStoreNames.contains(gameProgressStore)) {
          database.createObjectStore(gameProgressStore, { keyPath: 'id' })
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('No se pudo abrir IndexedDB.'))
    })
  }
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Operación de IndexedDB fallida.'))
  })
}

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Transacción de IndexedDB fallida.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Transacción de IndexedDB abortada.'))
  })
}
