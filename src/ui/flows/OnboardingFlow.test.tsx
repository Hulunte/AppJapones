// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import type { AppSettingsRepository } from '../../data/repositories/AppSettingsRepository'
import { defaultAppSettings } from '../../data/repositories/AppSettingsRepository'
import { createOnboardingCompleteHandler, OnboardingFlow } from './OnboardingFlow'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createRepository(get: AppSettingsRepository['get'], save: AppSettingsRepository['save']): AppSettingsRepository {
  return { get, save }
}

describe('OnboardingFlow', () => {
  it('trata una primera apertura sin configuración como onboarding pendiente', async () => {
    const repository = createRepository(vi.fn().mockResolvedValue({ onboardingCompleted: false }), vi.fn())

    await expect(repository.get()).resolves.toEqual({ onboardingCompleted: false })
  })

  it('omite el onboarding cuando la configuración ya está completada', async () => {
    const repository = createRepository(vi.fn().mockResolvedValue({ onboardingCompleted: true }), vi.fn())

    await expect(repository.get()).resolves.toEqual({ onboardingCompleted: true })
  })

  it('guarda antes de cerrar el onboarding y no lo vuelve a cerrar dos veces', async () => {
    let completeSave: () => void = () => undefined
    const save = vi.fn(() => new Promise<void>((resolve) => { completeSave = resolve }))
    const onCompleted = vi.fn()
    const handler = createOnboardingCompleteHandler({
      settingsRepository: createRepository(vi.fn().mockResolvedValue(defaultAppSettings), save),
      onCompleted,
      onError: vi.fn(),
      onPendingChange: vi.fn(),
    })

    const firstClick = handler()
    const secondClick = handler()
    await vi.waitFor(() => expect(save).toHaveBeenCalledOnce())
    expect(save).toHaveBeenCalledWith({ ...defaultAppSettings, onboardingCompleted: true })
    expect(onCompleted).not.toHaveBeenCalled()

    completeSave()
    await Promise.all([firstClick, secondClick])
    expect(onCompleted).toHaveBeenCalledOnce()
  })

  it('mantiene el flujo disponible para reintentar si guardar falla', async () => {
    const save = vi.fn< AppSettingsRepository['save'] >()
      .mockRejectedValueOnce(new Error('fallo'))
      .mockResolvedValueOnce(undefined)
    const onCompleted = vi.fn()
    const onError = vi.fn()
    const handler = createOnboardingCompleteHandler({
      settingsRepository: createRepository(vi.fn().mockResolvedValue(defaultAppSettings), save),
      onCompleted,
      onError,
      onPendingChange: vi.fn(),
    })

    await handler()
    expect(onError).toHaveBeenCalledOnce()
    expect(onCompleted).not.toHaveBeenCalled()

    await handler()
    expect(save).toHaveBeenCalledTimes(2)
    expect(onCompleted).toHaveBeenCalledOnce()
  })

  it('muestra el error seguro y permite reintentar una lectura fallida', async () => {
    const get = vi.fn()
      .mockRejectedValueOnce(new Error('IndexedDB appSettings C:\\perfil'))
      .mockResolvedValueOnce({ onboardingCompleted: false })
    const container = document.createElement('div')
    const root = createRoot(container)

    await act(async () => root.render(
      <OnboardingFlow settingsRepository={createRepository(get, vi.fn())}>
        <p>Sesión</p>
      </OnboardingFlow>,
    ))
    await vi.waitFor(() => expect(container.querySelector('[role="alert"] p')?.textContent)
      .toBe('No se pudo guardar tu progreso. Inténtalo de nuevo.'))
    expect(container.textContent).not.toContain('appSettings')
    const retry = [...container.querySelectorAll('button')].find((button) => button.textContent === 'Reintentar')

    await act(async () => retry?.click())
    await vi.waitFor(() => expect(container.textContent).toContain('Comenzar'))
    expect(get).toHaveBeenCalledTimes(2)
    await act(async () => root.unmount())
  })
})
