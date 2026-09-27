// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { hiragana, katakana, type KanaScript } from '../../data/kana/KanaCatalog'
import type { KanaProgressRepository } from '../../data/repositories/KanaProgressRepository'
import type { KanaProgress } from '../../domain/kana/KanaProgress'
import { KanaStudyFlow } from './KanaStudyFlow'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined

afterEach(async () => {
  await act(async () => root?.unmount())
  document.body.replaceChildren()
  root = undefined
})

describe('KanaStudyFlow', () => {
  it('presenta tres signos, los mezcla y desbloquea el siguiente tras dominarlos', async () => {
    const repository = memoryRepository()
    const random = cyclingRandom()
    const container = await render('hiragana', hiragana.slice(0, 4), repository, vi.fn(), vi.fn(), random)
    expect(container.textContent).toContain('Nuevo carácter')
    expect(container.textContent).toContain('あ')
    expect(container.textContent).toContain('a')

    await click(container, 'Ver siguiente carácter')
    expect(container.textContent).toContain('い')
    await click(container, 'Ver siguiente carácter')
    expect(container.textContent).toContain('う')
    await click(container, 'Comenzar práctica')

    for (let attempt = 0; attempt < 30 && !container.textContent?.includes('え'); attempt += 1) {
      const character = container.querySelector<HTMLElement>('.kana-study__character')?.textContent
      const expected = character === 'あ' ? 'a' : character === 'い' ? 'i' : 'u'
      await answer(container, expected)
      expect(container.textContent).toContain('Respuesta correcta')
      await click(container, 'Continuar')
    }

    expect(container.textContent).toContain('Nuevo carácter')
    expect(container.textContent).toContain('え')
    expect(repository.values.slice(0, 3).every((item) => item.state === 'learned')).toBe(true)
  })

  it('restablece la racha tras un error y muestra la lectura correcta', async () => {
    const repository = memoryRepository()
    const container = await render('katakana', katakana.slice(10, 11), repository)
    await click(container, 'Comenzar práctica')
    await answer(container, 'ka')
    expect(container.textContent).toContain('Respuesta incorrecta')
    expect(container.textContent).toContain('sa')
    expect(repository.values[0]).toMatchObject({ state: 'learning', correctStreak: 0, incorrectCount: 1 })
  })

  it('recupera progreso guardado y permite consultar las tablas o volver al inicio', async () => {
    const onBack = vi.fn()
    const onOpenReference = vi.fn()
    const repository = memoryRepository([{
      kanaId: hiragana[0]!.id, script: 'hiragana', state: 'learning', correctStreak: 1,
      correctCount: 1, incorrectCount: 0, lastPracticedAt: 1,
    }])
    const container = await render('hiragana', hiragana.slice(0, 2), repository, onBack, onOpenReference)
    expect(container.textContent).toContain('Nuevo carácter')
    expect(container.textContent).toContain('い')
    await click(container, 'Consultar tablas')
    await click(container, 'Volver al inicio')
    expect(onOpenReference).toHaveBeenCalledOnce()
    expect(onBack).toHaveBeenCalledOnce()
  })
})

async function render(
  script: KanaScript,
  entries = hiragana,
  repository = memoryRepository(),
  onBack = vi.fn(),
  onOpenReference = vi.fn(),
  random = () => 0,
) {
  const container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root?.render(
    <KanaStudyFlow script={script} entries={entries} repository={repository} onBack={onBack} onOpenReference={onOpenReference} random={random} />,
  ))
  return container
}

function cyclingRandom(): () => number {
  const values = [0, 0.42, 0.84, 0.2, 0.65, 0.95]
  let index = 0
  return () => values[index++ % values.length]!
}

function memoryRepository(initial: readonly KanaProgress[] = []): KanaProgressRepository & { values: KanaProgress[] } {
  const values = [...initial]
  return {
    values,
    async getAll(script) { return values.filter((item) => item.script === script) },
    async save(progress) {
      const index = values.findIndex((item) => item.kanaId === progress.kanaId)
      if (index < 0) values.push(progress)
      else values[index] = progress
    },
  }
}

async function answer(container: HTMLElement, value: string) {
  const input = container.querySelector('input')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await click(container, 'Responder')
}

async function click(container: HTMLElement, name: string) {
  await act(async () => button(container, name).click())
}

function button(container: HTMLElement, name: string): HTMLButtonElement {
  return [...container.querySelectorAll('button')].find((item) => item.textContent === name)!
}
