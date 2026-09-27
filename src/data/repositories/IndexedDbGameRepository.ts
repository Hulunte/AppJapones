import { emptyGameStats, type GameRepository, type GameStats } from './GameRepository'

const databaseName = 'app-japones'
const databaseVersion = 4
const gameStore = 'gameProgress'
const gameKey = 'state'
const requiredStores = [
  ['kanjiProgress', { keyPath: 'kanjiId' }],
  ['answerHistory', { keyPath: 'id' }],
  ['appSettings', undefined],
  [gameStore, { keyPath: 'id' }],
] as const

type PersistedGameProgress = {
  id: typeof gameKey
  stats: GameStats
  practicedCompoundIds: string[]
}

/** Guarda estadísticas arcade sin modificar el progreso de repaso espaciado. */
export class IndexedDbGameRepository implements GameRepository {
  public constructor(private readonly indexedDb: IDBFactory = globalThis.indexedDB) {}

  public async getStats(): Promise<GameStats> {
    const record = await this.getRecord()
    return Object.freeze({ ...(record?.stats ?? emptyGameStats) })
  }

  public async saveStats(stats: GameStats): Promise<void> {
    validateStats(stats)
    const current = await this.getRecord()
    await this.putRecord({
      id: gameKey,
      stats: { ...stats },
      practicedCompoundIds: [...(current?.practicedCompoundIds ?? [])],
    })
  }

  public async getPracticedCompoundIds(): Promise<readonly string[]> {
    return Object.freeze([...(await this.getRecord())?.practicedCompoundIds ?? []])
  }

  public async markCompoundPracticed(compoundId: string): Promise<void> {
    if (typeof compoundId !== 'string' || compoundId.trim().length === 0) {
      throw new TypeError('compoundId debe ser un string no vacío.')
    }
    const current = await this.getRecord()
    const ids = new Set(current?.practicedCompoundIds ?? [])
    ids.add(compoundId)
    await this.putRecord({
      id: gameKey,
      stats: { ...(current?.stats ?? emptyGameStats) },
      practicedCompoundIds: [...ids],
    })
  }

  private async getRecord(): Promise<PersistedGameProgress | undefined> {
    const database = await this.openDatabase()
    try {
      const transaction = database.transaction(gameStore, 'readonly')
      const value = await requestResult(transaction.objectStore(gameStore).get(gameKey))
      await transactionComplete(transaction)
      return isRecord(value) ? value : undefined
    } finally {
      database.close()
    }
  }

  private async putRecord(record: PersistedGameProgress): Promise<void> {
    const database = await this.openDatabase()
    try {
      const transaction = database.transaction(gameStore, 'readwrite')
      await requestResult(transaction.objectStore(gameStore).put(record))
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
        for (const [name, options] of requiredStores) {
          if (!request.result.objectStoreNames.contains(name)) {
            options === undefined
              ? request.result.createObjectStore(name)
              : request.result.createObjectStore(name, options)
          }
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('No se pudo abrir IndexedDB.'))
    })
  }
}

function isRecord(value: unknown): value is PersistedGameProgress {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Partial<PersistedGameProgress>
  try {
    validateStats(record.stats as GameStats)
  } catch {
    return false
  }
  return record.id === gameKey
    && Array.isArray(record.practicedCompoundIds)
    && record.practicedCompoundIds.every((id) => typeof id === 'string' && id.length > 0)
}

function validateStats(stats: GameStats): void {
  if (typeof stats !== 'object' || stats === null) throw new TypeError('Las estadísticas deben ser un objeto.')
  for (const key of ['highScore', 'gamesPlayed', 'totalHits', 'totalMisses', 'maxCombo'] as const) {
    if (!Number.isInteger(stats[key]) || stats[key] < 0) throw new RangeError(`${key} debe ser un entero no negativo.`)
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
