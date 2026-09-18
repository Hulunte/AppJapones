import { describe, expect, it, vi } from 'vitest'
import type { AppSettingsRepository } from '../../data/repositories/AppSettingsRepository'
import { createOnboardingCompleteHandler } from './OnboardingFlow'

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
      settingsRepository: createRepository(vi.fn(), save),
      onCompleted,
      onError: vi.fn(),
      onPendingChange: vi.fn(),
    })

    const firstClick = handler()
    const secondClick = handler()
    expect(save).toHaveBeenCalledOnce()
    expect(save).toHaveBeenCalledWith({ onboardingCompleted: true })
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
      settingsRepository: createRepository(vi.fn(), save),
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
})
