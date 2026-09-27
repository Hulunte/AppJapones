// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import kanjiRecords from '../data/kanji.initial.json'
import { IndexedDbProgressRepository } from '../data/repositories/IndexedDbProgressRepository'
import App from './App'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined
let container: HTMLDivElement | undefined

beforeEach(async () => {
  Object.defineProperty(globalThis, 'indexedDB', {
    configurable: true,
    value: new IDBFactory(),
  })
})

afterEach(async () => {
  await act(async () => root?.unmount())
  container?.remove()
  root = undefined
  container = undefined
})

describe('integración de la aplicación', () => {
  it('continúa con otro kanji después del primer acierto de una vuelta mezclada', async () => {
    const repository = new IndexedDbProgressRepository()

    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await act(async () => root?.render(<App />))

    await waitFor(() => expect(buttonNamed('Estudiar')).not.toBeNull())
    await act(async () => click(buttonNamed('Estudiar')!))
    await waitFor(() => expect(container?.textContent).toContain('Kanji nuevo'))
    const firstRecord = kanjiRecords.find((record) =>
      container?.textContent?.includes(record.character),
    )
    expect(firstRecord).toBeDefined()
    await act(async () => click(buttonNamed('Continuar')!))

    await waitFor(() => expect(container?.querySelector('input')).not.toBeNull())
    expect(container.textContent).toContain(firstRecord!.character)

    await act(async () => {
      enterAnswer(container!.querySelector('input')!, firstRecord!.targetReading.romaji)
      click(buttonNamed('Responder')!)
    })
    await waitFor(() => expect(container?.textContent).toContain('Respuesta correcta'))

    await act(async () => click(buttonNamed('Continuar')!))
    await waitFor(() => expect(container?.textContent).not.toContain('Respuesta correcta'))
    expect(container?.textContent).not.toContain('No hay un ejercicio disponible.')
    expect(container?.textContent).not.toContain('No hay más ejercicios pendientes.')
    expect(container?.textContent).not.toContain(firstRecord!.character)

    await expect(repository.get(firstRecord!.id)).resolves.toMatchObject({
      state: 'kana',
      correctCount: 1,
      nextReviewAt: expect.any(Number),
    })
  }, 15_000)

  it('abre el catálogo compuesto y permite practicar una palabra completa', async () => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await act(async () => root?.render(<App />))

    await waitFor(() => expect(buttonNamed('Kanji compuestos')).not.toBeNull())
    await act(async () => click(buttonNamed('Kanji compuestos')!))
    await waitFor(() => expect(container?.textContent).toContain('20 palabras encontradas'))
    expect(container?.textContent).toContain('名前')

    await act(async () => click(buttonNamed('Estudiar palabras')!))
    await waitFor(() => expect(container?.textContent).toContain('¿Cómo se lee esta palabra?'))
    expect(container?.textContent).toContain('日本')

    await act(async () => {
      enterAnswer(container!.querySelector('input')!, 'nihon')
      click(buttonNamed('Responder')!)
    })
    await waitFor(() => expect(container?.textContent).toContain('Respuesta correcta'))
    expect(container?.textContent).toContain('にほん · nihon')
  }, 15_000)

  it('permite estudiar desde el catálogo de kanji repasados y ofrece navegación arriba y abajo', async () => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await act(async () => root?.render(<App />))

    await waitFor(() => expect(buttonNamed('Kanji repasados')).not.toBeNull())
    await act(async () => click(buttonNamed('Kanji repasados')!))
    await waitFor(() => expect(container?.textContent).toContain('Aún no hay kanji repasados'))
    expect(buttonsNamed('Volver al inicio')).toHaveLength(2)
    expect(buttonsNamed('Estudiar kanji')).toHaveLength(2)

    await act(async () => click(buttonsNamed('Estudiar kanji')[0]!))
    await waitFor(() => expect(container?.textContent).toContain('Kanji nuevo'))
  }, 15_000)

  it('abre el modo juego y vuelve al menú cuando todavía no hay contenido visto', async () => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await act(async () => root?.render(<App />))

    await waitFor(() => expect(buttonNamed('Modo juego')).not.toBeNull())
    await act(async () => click(buttonNamed('Modo juego')!))
    await waitFor(() => expect(container?.textContent).toContain('Primero aprende algunos kanji'))
    await act(async () => click(buttonNamed('Volver al inicio')!))
    await waitFor(() => expect(buttonNamed('Estudiar')).not.toBeNull())
  })

  it('navega entre el menú, la práctica de kana y las tablas de consulta', async () => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await act(async () => root?.render(<App />))

    await waitFor(() => expect(buttonNamed('Practicar hiragana')).not.toBeNull())
    await act(async () => click(buttonNamed('Practicar hiragana')!))
    await waitFor(() => expect(container?.textContent).toContain('Nuevo carácter'))
    expect(container?.textContent).toContain('あ')
    await act(async () => click(buttonNamed('Ver siguiente carácter')!))
    await waitFor(() => expect(container?.textContent).toContain('い'))
    await act(async () => click(buttonNamed('Ver siguiente carácter')!))
    await waitFor(() => expect(container?.textContent).toContain('う'))
    await act(async () => click(buttonNamed('Comenzar práctica')!))
    await waitFor(() => expect(container?.textContent).toContain('¿Cómo se lee este hiragana?'))
    const practicedHiragana = container?.querySelector<HTMLElement>('.kana-study__character')?.textContent
    expect(['あ', 'い', 'う']).toContain(practicedHiragana)

    await act(async () => {
      enterAnswer(container!.querySelector('input')!, practicedHiragana === 'い' ? 'i' : practicedHiragana === 'う' ? 'u' : 'a')
      click(buttonNamed('Responder')!)
    })
    await waitFor(() => expect(container?.textContent).toContain('Respuesta correcta'))

    await act(async () => click(buttonNamed('Consultar tablas')!))
    await waitFor(() => expect(container?.textContent).toContain('Tablas de hiragana y katakana'))
    expect(container?.querySelectorAll('.kana-reference__cell')).toHaveLength(208)

    await act(async () => click(buttonNamed('Practicar katakana')!))
    await waitFor(() => expect(container?.textContent).toContain('Nuevo carácter'))
    expect(container?.textContent).toContain('ア')
    await act(async () => click(buttonNamed('Ver siguiente carácter')!))
    await waitFor(() => expect(container?.textContent).toContain('イ'))
    await act(async () => click(buttonNamed('Ver siguiente carácter')!))
    await waitFor(() => expect(container?.textContent).toContain('ウ'))
    await act(async () => click(buttonNamed('Comenzar práctica')!))
    await waitFor(() => expect(container?.textContent).toContain('¿Cómo se lee este katakana?'))
    const practicedKatakana = container?.querySelector<HTMLElement>('.kana-study__character')?.textContent
    expect(['ア', 'イ', 'ウ']).toContain(practicedKatakana)

    await act(async () => click(buttonNamed('Volver al inicio')!))
    await waitFor(() => expect(buttonNamed('Tablas de kana')).not.toBeNull())
  }, 15_000)
})

function buttonNamed(name: string): HTMLButtonElement | null {
  return Array.from(container?.querySelectorAll('button') ?? [])
    .find((button) => button.textContent?.includes(name)) ?? null
}

function buttonsNamed(name: string): HTMLButtonElement[] {
  return Array.from(container?.querySelectorAll('button') ?? [])
    .filter((button) => button.textContent?.includes(name))
}

function click(element: Element): void {
  element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

function enterAnswer(input: HTMLInputElement, answer: string): void {
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  valueSetter?.call(input, answer)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

async function waitFor(assertion: () => void): Promise<void> {
  let lastError: unknown
  for (let attempt = 0; attempt < 200; attempt += 1) {
    let passed = false
    await act(async () => {
      await new Promise<void>((resolve) => setTimeout(resolve, 10))
      try {
        assertion()
        passed = true
      } catch (error) {
        lastError = error
      }
    })
    if (passed) return
  }
  throw lastError
}
