import { deserializeKanaProgress, type KanaProgress } from '../../domain/kana/KanaProgress'
import type { KanaScript } from '../kana/KanaCatalog'
import type { KanaProgressRepository } from './KanaProgressRepository'

const databaseName = 'app-japones-kana'
const databaseVersion = 1
const storeName = 'kanaProgress'

/** Persiste el aprendizaje de kana sin mezclarlo con el progreso de kanji. */
export class IndexedDbKanaProgressRepository implements KanaProgressRepository {
  public constructor(private readonly indexedDb: IDBFactory = globalThis.indexedDB) {}

  public async getAll(script: KanaScript): Promise<readonly KanaProgress[]> {
    const database = await this.openDatabase()
    try {
      const transaction = database.transaction(storeName, 'readonly')
      const values = await requestResult(transaction.objectStore(storeName).getAll())
      await transactionComplete(transaction)
      return Object.freeze(values.map(deserializeKanaProgress).filter((item) => item.script === script))
    } finally {
      database.close()
    }
  }

  public async save(progress: KanaProgress): Promise<void> {
    const value = deserializeKanaProgress(progress)
    const database = await this.openDatabase()
    try {
      const transaction = database.transaction(storeName, 'readwrite')
      await requestResult(transaction.objectStore(storeName).put({ ...value }))
      await transactionComplete(transaction)
    } finally {
      database.close()
    }
  }

  private openDatabase(): Promise<IDBDatabase> {
    if (!this.indexedDb) return Promise.reject(new Error('IndexedDB no está disponible.'))
    return new Promise((resolve, reject) => {
      const request = this.indexedDb.open(databaseName, databaseVersion)
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(storeName)) {
          request.result.createObjectStore(storeName, { keyPath: 'kanaId' })
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('No se pudo abrir el progreso de kana.'))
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
