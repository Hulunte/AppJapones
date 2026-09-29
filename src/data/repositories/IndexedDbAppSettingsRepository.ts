import {
  defaultAppSettings,
  type AppLanguage,
  type AppSettings,
  type AppSettingsRepository,
  type TextSize,
} from './AppSettingsRepository'

const databaseName = 'app-japones'
const databaseVersion = 4
const settingsStore = 'appSettings'
const progressStore = 'kanjiProgress'
const answerHistoryStore = 'answerHistory'
const settingsKey = 'settings'
const gameProgressStore = 'gameProgress'
/** Persiste las preferencias globales de la aplicación en IndexedDB. */
export class IndexedDbAppSettingsRepository implements AppSettingsRepository {
  public constructor(private readonly indexedDb: IDBFactory = globalThis.indexedDB) {}

  public async get(): Promise<AppSettings> {
    const database = await this.openDatabase()
    try {
      const transaction = database.transaction(settingsStore, 'readonly')
      const value = await requestResult(transaction.objectStore(settingsStore).get(settingsKey))
      await transactionComplete(transaction)

      return normalizeSettings(value)
    } finally {
      database.close()
    }
  }

  public async save(settings: AppSettings): Promise<void> {
    const database = await this.openDatabase()
    try {
      const transaction = database.transaction(settingsStore, 'readwrite')
      await requestResult(transaction.objectStore(settingsStore).put(
        { ...settings },
        settingsKey,
      ))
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
        if (!database.objectStoreNames.contains(progressStore)) {
          database.createObjectStore(progressStore, { keyPath: 'kanjiId' })
        }
        if (!database.objectStoreNames.contains(answerHistoryStore)) {
          database.createObjectStore(answerHistoryStore, { keyPath: 'id' })
        }
        if (!database.objectStoreNames.contains(settingsStore)) {
          database.createObjectStore(settingsStore)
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

function normalizeSettings(value: unknown): AppSettings {
  if (typeof value !== 'object' || value === null) return { ...defaultAppSettings }
  const record = value as Record<string, unknown>
  return {
    onboardingCompleted: record.onboardingCompleted === true,
    language: isLanguage(record.language) ? record.language : defaultAppSettings.language,
    fullscreen: record.fullscreen === true,
    reducedMotion: record.reducedMotion === true,
    textSize: isTextSize(record.textSize) ? record.textSize : defaultAppSettings.textSize,
  }
}

function isLanguage(value: unknown): value is AppLanguage { return value === 'es' || value === 'en' }
function isTextSize(value: unknown): value is TextSize { return value === 'normal' || value === 'large' }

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
