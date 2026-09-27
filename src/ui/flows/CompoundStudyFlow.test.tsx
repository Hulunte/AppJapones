// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { compoundWords } from '../../data/compounds/CompoundCatalog'
import { CompoundStudyFlow } from './CompoundStudyFlow'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined
afterEach(async () => {
  await act(async () => root?.unmount())
  document.body.replaceChildren()
  root = undefined
})

describe('CompoundStudyFlow', () => {
  it('evalúa la lectura completa correcta y avanza a otra palabra', async () => {
    const container = await render()
    expect(container.textContent).toContain('日本')

    await answer(container, 'nihon')
    expect(container.textContent).toContain('Respuesta correcta')
    expect(container.textContent).toContain('にほん · nihon')
    expect(container.textContent).toContain('Japón')
    expect(container.textContent).toContain('日 + 本')

    await act(async () => buttonNamed(container, 'Continuar').click())
    expect(container.textContent).toContain('日本人')
    expect(container.textContent).not.toContain('Respuesta correcta')
  })

  it('acepta una equivalencia declarada y normaliza espacios y mayúsculas', async () => {
    const container = await render()
    await answer(container, '  NIPPON  ')
    expect(container.textContent).toContain('Respuesta correcta')
  })

  it('registra la palabra practicada sin modificar progreso individual', async () => {
    const onPracticed = vi.fn().mockResolvedValue(undefined)
    const container = await render(vi.fn(), onPracticed)
    await answer(container, 'nihon')
    expect(onPracticed).toHaveBeenCalledWith(compoundWords[0]!.id)
  })

  it('muestra la corrección después de una respuesta incorrecta', async () => {
    const container = await render()
    await answer(container, 'hon')
    expect(container.textContent).toContain('Respuesta incorrecta')
    expect(container.textContent).toContain('Tu respuesta: hon')
    expect(container.textContent).toContain('にほん · nihon')
  })

  it('permite volver al inicio sin depender del progreso individual', async () => {
    const onBack = vi.fn()
    const container = await render(onBack)
    await act(async () => buttonNamed(container, 'Volver al inicio').click())
    expect(onBack).toHaveBeenCalledOnce()
  })
})

async function render(
  onBack = vi.fn(),
  onPracticed?: (compoundId: string) => Promise<void> | void,
): Promise<HTMLDivElement> {
  const container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root?.render(
    <CompoundStudyFlow
      words={compoundWords}
      onBack={onBack}
      {...(onPracticed === undefined ? {} : { onPracticed })}
    />,
  ))
  return container
}

async function answer(container: HTMLElement, value: string): Promise<void> {
  const input = container.querySelector('input')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => buttonNamed(container, 'Responder').click())
}

function buttonNamed(container: HTMLElement, name: string): HTMLButtonElement {
  return [...container.querySelectorAll('button')].find((button) => button.textContent === name)!
}
