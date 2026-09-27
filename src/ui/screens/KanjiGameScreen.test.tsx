// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TargetReading } from '../../domain/kanji/TargetReading'
import { emptyGameStats } from '../../data/repositories/GameRepository'
import type { GameContent } from '../../game/KanjiGameEngine'
import { KanjiGameScreen } from './KanjiGameScreen'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const pool: readonly GameContent[] = [{
  id: 'kanji:day', kind: 'kanji', display: '日',
  targetReading: new TargetReading({ kana: 'ひ', romaji: 'hi', acceptedEquivalents: [] }),
  meaning: 'día',
}]
let root: Root | undefined

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
})

afterEach(async () => {
  await act(async () => root?.unmount())
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  root = undefined
})

describe('KanjiGameScreen', () => {
  it('inicia, acepta romaji, actualiza puntuación y permite pausar', async () => {
    const container = await render(pool)
    await act(async () => buttonNamed(container, 'Comenzar partida').click())
    expect(container.textContent).toContain('日')
    expect(container.textContent).toContain('Puntos 0')

    const input = container.querySelector('input')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, 'hi')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(container.textContent).toContain('Puntos 100')
    expect(container.textContent).toContain('¡Correcto!')

    await act(async () => buttonNamed(container, 'Pausa').click())
    expect(container.textContent).toContain('Partida en pausa')
    expect(buttonNamed(container, 'Reanudar')).toBeDefined()
  })

  it('explica por qué está bloqueado y permite volver si no hay contenido visto', async () => {
    const onBack = vi.fn()
    const container = await render([], onBack)
    expect(container.textContent).toContain('Primero aprende algunos kanji')
    await act(async () => buttonNamed(container, 'Volver al inicio').click())
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('inicia una partida nueva desde el resumen sin dejar la pantalla vacía', async () => {
    let frameCallback: FrameRequestCallback | undefined
    let frameId = 0
    vi.stubGlobal('requestAnimationFrame', vi.fn((callback: FrameRequestCallback) => {
      frameCallback = callback
      frameId += 1
      return frameId
    }))
    const container = await render(pool)
    await act(async () => buttonNamed(container, 'Comenzar partida').click())

    let now = performance.now()
    for (let frame = 0; frame < 240 && !container.textContent?.includes('¡Buen entrenamiento!'); frame += 1) {
      now += 250
      const callback = frameCallback
      frameCallback = undefined
      await act(async () => callback?.(now))
    }

    expect(container.textContent).toContain('¡Buen entrenamiento!')
    await act(async () => buttonNamed(container, 'Jugar otra vez').click())
    expect(container.textContent).toContain('日')
    expect(container.textContent).toContain('Puntos 0')
    expect(container.textContent).not.toContain('¡Buen entrenamiento!')

    const restartedFrame = frameCallback
    await act(async () => restartedFrame?.(0))
    expect(container.textContent).toContain('日')
    expect(container.textContent).not.toBe('')
  })
})

async function render(items: readonly GameContent[], onBack = vi.fn()) {
  const container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root?.render(
    <KanjiGameScreen pool={items} stats={emptyGameStats} onGameOver={vi.fn()} onBack={onBack} />,
  ))
  return container
}

function buttonNamed(container: HTMLElement, name: string): HTMLButtonElement {
  return [...container.querySelectorAll('button')].find((button) => button.textContent === name)!
}
