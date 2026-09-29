import { describe, expect, it } from 'vitest'
import { IndexedDbAppSettingsRepository } from './IndexedDbAppSettingsRepository'
import type { AppSettingsRepository } from './AppSettingsRepository'
import { defaultAppSettings } from './AppSettingsRepository'

describe('IndexedDbAppSettingsRepository', () => {
  it('coincide con el contrato AppSettingsRepository', () => {
    const repository: AppSettingsRepository = new IndexedDbAppSettingsRepository(createIndexedDb() as unknown as IDBFactory)

    expect(repository).toBeInstanceOf(IndexedDbAppSettingsRepository)
  })

  it('considera pendiente el onboarding cuando no existe configuración', async () => {
    const repository = new IndexedDbAppSettingsRepository(createIndexedDb() as unknown as IDBFactory)

    await expect(repository.get()).resolves.toEqual(defaultAppSettings)
  })

  it('guarda y recupera la configuración en el object store appSettings', async () => {
    const indexedDb = createIndexedDb()
    const repository = new IndexedDbAppSettingsRepository(indexedDb as unknown as IDBFactory)

    await repository.save({ ...defaultAppSettings, onboardingCompleted: true, language: 'en' })

    await expect(repository.get()).resolves.toEqual({ ...defaultAppSettings, onboardingCompleted: true, language: 'en' })
    expect(indexedDb.createdStores).toContain('appSettings')
  })

  it('reemplaza la configuración sin mutar el objeto recibido', async () => {
    const repository = new IndexedDbAppSettingsRepository(createIndexedDb() as unknown as IDBFactory)
    const settings = { ...defaultAppSettings, onboardingCompleted: true }

    await repository.save(settings)
    await repository.save({ ...defaultAppSettings, onboardingCompleted: false, textSize: 'large' })

    expect(settings).toEqual({ ...defaultAppSettings, onboardingCompleted: true })
    await expect(repository.get()).resolves.toEqual({ ...defaultAppSettings, textSize: 'large' })
  })

  it.each(['get', 'put'] as const)('propaga un fallo de %s para permitir reintento', async (operation) => {
    const repository = new IndexedDbAppSettingsRepository(createIndexedDb(operation) as unknown as IDBFactory)

    const result = operation === 'get'
      ? repository.get()
      : repository.save({ ...defaultAppSettings, onboardingCompleted: true })

    await expect(result).rejects.toThrow('fallo interno sensible')
  })
})

function createIndexedDb(failingOperation?: 'get' | 'put') {
  const stores = new Map<string, Map<IDBValidKey, unknown>>()
  const createdStores: string[] = []
  let upgraded = false

  return {
    createdStores,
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
        createObjectStore: (name: string) => {
          createdStores.push(name)
          stores.set(name, new Map())
        },
        close: () => undefined,
        transaction: (name: string) => createTransaction(stores.get(name)!, failingOperation),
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

function createTransaction(records: Map<IDBValidKey, unknown>, failingOperation?: 'get' | 'put') {
  const transaction: {
    oncomplete?: () => void
    onerror?: () => void
    onabort?: () => void
    error?: DOMException | null
    objectStore?: () => unknown
  } = {}
  const complete = () => queueMicrotask(() => transaction.oncomplete?.())
  const request = (value: unknown, operation: 'get' | 'put') => {
    const result: { result?: unknown; error?: DOMException | null; onsuccess?: () => void; onerror?: () => void } = {}
    queueMicrotask(() => {
      if (operation === failingOperation) {
        result.error = new DOMException('fallo interno sensible')
        result.onerror?.()
        return
      }
      result.result = value
      result.onsuccess?.()
      complete()
    })
    return result
  }

  transaction.objectStore = () => ({
    get: (key: IDBValidKey) => request(records.get(key), 'get'),
    put: (value: object, key: IDBValidKey) => {
      records.set(key, { ...value })
      return request(key, 'put')
    },
  })
  return transaction
}
