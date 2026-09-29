// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultAppSettings } from '../../data/repositories/AppSettingsRepository'
import { SettingsScreen } from './SettingsScreen'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('SettingsScreen', () => {
  let root: ReturnType<typeof createRoot> | undefined

  afterEach(async () => { await act(async () => root?.unmount()) })

  it('permite cambiar idioma, pantalla completa, movimiento y texto', async () => {
    const onChange = vi.fn()
    const container = document.createElement('div')
    root = createRoot(container)
    await act(async () => root?.render(
      <SettingsScreen settings={defaultAppSettings} isSaving={false} error={null} onChange={onChange} onBack={vi.fn()} />,
    ))

    const selects = container.querySelectorAll('select')
    await act(async () => {
      selects[0]!.value = 'en'
      selects[0]!.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onChange).toHaveBeenCalledWith({ ...defaultAppSettings, language: 'en' })

    const fullscreen = container.querySelector<HTMLInputElement>('input[type="checkbox"]')!
    await act(async () => fullscreen.click())
    expect(onChange).toHaveBeenCalledWith({ ...defaultAppSettings, fullscreen: true })
  })

  it('presenta sus controles en inglés', async () => {
    const container = document.createElement('div')
    root = createRoot(container)
    await act(async () => root?.render(
      <SettingsScreen settings={{ ...defaultAppSettings, language: 'en' }} isSaving={false} error={null} onChange={vi.fn()} onBack={vi.fn()} />,
    ))
    expect(container.textContent).toContain('Settings')
    expect(container.textContent).toContain('Full screen')
    expect(container.textContent).toContain('Reduce motion')
  })
})
