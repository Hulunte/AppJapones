import { describe, expect, it } from 'vitest'
import { IndexedDbAppSettingsRepository } from './IndexedDbAppSettingsRepository'
import type { AppSettingsRepository } from './AppSettingsRepository'

describe('IndexedDbAppSettingsRepository', () => {
  it('coincide con el contrato AppSettingsRepository', () => {
    const repository: AppSettingsRepository = new IndexedDbAppSettingsRepository(createIndexedDb() as unknown as IDBFactory)

    expect(repository).toBeInstanceOf(IndexedDbAppSettingsRepository)
  })

  it('considera pendiente el onboarding cuando no existe configuración', async () => {
    const repository = new IndexedDbAppSettingsRepository(createIndexedDb() as unknown as IDBFactory)

    await expect(repository.get()).resolves.toEqual({ onboardingCompleted: false })
  })

  it('guarda y recupera la configuración en el object store appSettings', async () => {
    const indexedDb = createIndexedDb()
    const repository = new IndexedDbAppSettingsRepository(indexedDb as unknown as IDBFactory)

    await repository.save({ onboardingCompleted: true })

    await expect(repository.get()).resolves.toEqual({ onboardingCompleted: true })
    expect(indexedDb.createdStores).toContain('appSettings')
  })

  it('reemplaza la configuración sin mutar el objeto recibido', async () => {
    const repository = new IndexedDbAppSettingsRepository(createIndexedDb() as unknown as IDBFactory)
    const settings = { onboardingCompleted: true }

    await repository.save(settings)
    await repository.save({ onboardingCompleted: false })

    expect(settings).toEqual({ onboardingCompleted: true })
    await expect(repository.get()).resolves.toEqual({ onboardingCompleted: false })
  })
})

function createIndexedDb() {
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
        transaction: (name: string) => createTransaction(stores.get(name)!),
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

function createTransaction(records: Map<IDBValidKey, unknown>) {
  const transaction: {
    oncomplete?: () => void
    onerror?: () => void
    onabort?: () => void
    error?: DOMException | null
    objectStore?: () => unknown
  } = {}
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
    get: (key: IDBValidKey) => request(records.get(key)),
    put: (value: object, key: IDBValidKey) => {
      records.set(key, { ...value })
      return request(key)
    },
  })
  return transaction
}
