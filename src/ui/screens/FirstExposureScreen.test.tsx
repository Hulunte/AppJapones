// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Kanji } from '../../domain/kanji/Kanji'
import { FirstExposureScreen } from './FirstExposureScreen'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const kanji = new Kanji({
  id: 'nichi',
  character: '日',
  targetReading: { kana: 'ひ', romaji: 'hi', acceptedEquivalents: [] },
  meaningEs: { text: 'día' },
  learningOrder: 1,
  priority: 50,
})

describe('FirstExposureScreen', () => {
  it('muestra el contenido principal, todas las ayudas y la acción primaria', () => {
    const markup = renderToStaticMarkup(<FirstExposureScreen kanji={kanji} onContinue={vi.fn()} />)

    expect(markup).toContain('<main class="app-shell__main"')
    expect(markup).toContain('aria-label="Kanji nuevo"')
    expect(markup).toContain('>日</p>')
    expect(markup).toContain('>ひ</dd>')
    expect(markup).toContain('>hi</dd>')
    expect(markup).toContain('>día</dd>')
    expect(markup).toContain('lectura objetivo del kanji individual')
    expect(markup).toContain('なまえ / namae')
    expect(markup).toContain('class="primary-button"')

    expect(markup).toContain('>Continuar</button>')
    expect(markup).toContain('Presiona <kbd>Enter</kbd>')
    expect(markup).toContain('autofocus=""')
    expect(markup).not.toContain('<input')
  })

  it('permite continuar con Enter cuando el foco no está en otro control', async () => {
    const onContinue = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(<FirstExposureScreen kanji={kanji} onContinue={onContinue} />))

    await act(async () => {
      ;(document.activeElement as HTMLElement | null)?.blur()
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })

    expect(onContinue).toHaveBeenCalledOnce()
    await act(async () => root.unmount())
    container.remove()
  })

  it('llama una vez a onContinue al pulsar Continuar sin modificar el kanji', async () => {
    const onContinue = vi.fn()
    const before = kanji.toJSON()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(<FirstExposureScreen kanji={kanji} onContinue={onContinue} />))

    await act(async () => container.querySelector<HTMLButtonElement>('.primary-button')?.click())

    expect(onContinue).toHaveBeenCalledTimes(1)
    expect(kanji.toJSON()).toEqual(before)
    await act(async () => root.unmount())
    container.remove()
  })
})
