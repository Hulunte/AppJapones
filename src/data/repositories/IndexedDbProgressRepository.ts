import {
  deserializeProgress,
  serializeProgress,
  type KanjiProgress,
} from '../../domain/progress/KanjiProgress'
import type { ProgressRepository } from './ProgressRepository'

const databaseName = 'app-japones'
const databaseVersion = 4
const storeName = 'kanjiProgress'
const answerHistoryStore = 'answerHistory'
const appSettingsStore = 'appSettings'
const gameProgressStore = 'gameProgress'

export class IndexedDbProgressRepository implements ProgressRepository {
  public constructor(private readonly indexedDb: IDBFactory = globalThis.indexedDB) {}

  public async getAll(): Promise<readonly KanjiProgress[]> {
    const database = await this.openDatabase()
    try {
      const transaction = database.transaction(storeName, 'readonly')
      const values = await requestResult(transaction.objectStore(storeName).getAll())
      await transactionComplete(transaction)

      return Object.freeze(values.map(deserializeProgress))
    } finally {
      database.close()
    }
  }

  public async get(kanjiId: string): Promise<KanjiProgress | undefined> {
    const database = await this.openDatabase()
    try {
      const transaction = database.transaction(storeName, 'readonly')
      const value = await requestResult(transaction.objectStore(storeName).get(kanjiId))
      await transactionComplete(transaction)

      return value === undefined ? undefined : deserializeProgress(value)
    } finally {
      database.close()
    }
  }

  public async save(progress: KanjiProgress): Promise<void> {
    const database = await this.openDatabase()
    try {
      const transaction = database.transaction(storeName, 'readwrite')
      await requestResult(transaction.objectStore(storeName).put(serializeProgress(progress)))
      await transactionComplete(transaction)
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
        if (!database.objectStoreNames.contains(storeName)) {
          database.createObjectStore(storeName, { keyPath: 'kanjiId' })
        }
        if (!database.objectStoreNames.contains(answerHistoryStore)) {
          database.createObjectStore(answerHistoryStore, { keyPath: 'id' })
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
