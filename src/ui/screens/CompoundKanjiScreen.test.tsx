// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { compoundWords } from '../../data/compounds/CompoundCatalog'
import { CompoundKanjiScreen } from './CompoundKanjiScreen'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined
afterEach(async () => {
  await act(async () => root?.unmount())
  document.body.replaceChildren()
  root = undefined
})

describe('CompoundKanjiScreen', () => {
  it('muestra palabras completas con lectura, significado y componentes', async () => {
    const container = await render()
    expect(container.textContent).toContain('日本')
    expect(container.textContent).toContain('にほん')
    expect(container.textContent).toContain('nihon')
    expect(container.textContent).toContain('Japón')
    expect(container.textContent).toContain('日 + 本')
    expect(container.textContent).toContain('20 palabras encontradas')
  })

  it('busca por español y por romaji', async () => {
    const container = await render()
    const input = container.querySelector('input')!

    await act(async () => setInput(input, 'escuela primaria'))
    expect(container.textContent).toContain('小学校')
    expect(container.textContent).toContain('1 palabra encontrada')

    await act(async () => setInput(input, 'namae'))
    expect(container.textContent).toContain('名前')
    expect(container.textContent).not.toContain('小学校')
  })

  it('permite volver al menú', async () => {
    const onBack = vi.fn()
    const container = await render(onBack)
    expect(buttonsNamed(container, 'Volver al inicio')).toHaveLength(2)
    await act(async () => buttonsNamed(container, 'Volver al inicio')[0]!.click())
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('permite iniciar el estudio de palabras', async () => {
    const onStudy = vi.fn()
    const container = await render(vi.fn(), onStudy)
    expect(buttonsNamed(container, 'Estudiar palabras')).toHaveLength(2)
    await act(async () => buttonsNamed(container, 'Estudiar palabras')[0]!.click())
    expect(onStudy).toHaveBeenCalledOnce()
  })
})

async function render(onBack = vi.fn(), onStudy = vi.fn()): Promise<HTMLDivElement> {
  const container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root?.render(<CompoundKanjiScreen words={compoundWords} onStudy={onStudy} onBack={onBack} />))
  return container
}

function setInput(input: HTMLInputElement, value: string): void {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function buttonsNamed(container: HTMLElement, name: string): HTMLButtonElement[] {
  return [...container.querySelectorAll('button')].filter((button) => button.textContent === name)
}
