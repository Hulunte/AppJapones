// @vitest-environment jsdom
import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HomeScreen } from './HomeScreen'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined

afterEach(async () => {
  await act(async () => root?.unmount())
  document.body.replaceChildren()
  root = undefined
})

describe('HomeScreen', () => {
  it('ofrece estudio, kanji repasados y palabras compuestas', async () => {
    const onStudy = vi.fn()
    const onReviewedKanji = vi.fn()
    const onCompoundKanji = vi.fn()
    const onCompoundStudy = vi.fn()
    const onHiraganaStudy = vi.fn()
    const onKatakanaStudy = vi.fn()
    const onKanaReference = vi.fn()
    const onGame = vi.fn()
    const onSources = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)

    await act(async () => root?.render(
      <HomeScreen
        onStudy={onStudy}
        onReviewedKanji={onReviewedKanji}
        onCompoundKanji={onCompoundKanji}
        onCompoundStudy={onCompoundStudy}
        onHiraganaStudy={onHiraganaStudy}
        onKatakanaStudy={onKatakanaStudy}
        onKanaReference={onKanaReference}
        onGame={onGame}
        onSources={onSources}
        unlockedCount={12}
      />,
    ))

    const buttons = Array.from(container.querySelectorAll('button'))
    const study = buttons.find((button) => button.textContent?.includes('Estudiar'))!
    const reviewed = buttons.find((button) => button.textContent?.includes('Kanji repasados'))!
    const compounds = buttons.find((button) => button.textContent?.includes('Kanji compuestos'))!
    const sources = buttons.find((button) => button.textContent?.includes('Fuentes y licencias'))!
    const compoundStudy = buttons.find((button) => button.textContent?.includes('Practicar compuestos'))!
    const game = buttons.find((button) => button.textContent?.includes('Modo juego'))!
    const hiragana = buttons.find((button) => button.textContent?.includes('Practicar hiragana'))!
    const katakana = buttons.find((button) => button.textContent?.includes('Practicar katakana'))!
    const kanaReference = buttons.find((button) => button.textContent?.includes('Tablas de kana'))!

    await act(async () => study.click())
    await act(async () => reviewed.click())
    await act(async () => compounds.click())
    await act(async () => compoundStudy.click())
    await act(async () => game.click())
    await act(async () => hiragana.click())
    await act(async () => katakana.click())
    await act(async () => kanaReference.click())
    await act(async () => sources.click())

    expect(onStudy).toHaveBeenCalledOnce()
    expect(onReviewedKanji).toHaveBeenCalledOnce()
    expect(onCompoundKanji).toHaveBeenCalledOnce()
    expect(onCompoundStudy).toHaveBeenCalledOnce()
    expect(onGame).toHaveBeenCalledOnce()
    expect(onHiraganaStudy).toHaveBeenCalledOnce()
    expect(onKatakanaStudy).toHaveBeenCalledOnce()
    expect(onKanaReference).toHaveBeenCalledOnce()
    expect(onSources).toHaveBeenCalledOnce()
    expect(compounds.disabled).toBe(false)
    expect(container.textContent).toContain('12 de 2,578 kanji desbloqueados')
  })

  it('muestra el menú en inglés y abre configuración', async () => {
    const onSettings = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    const noop = () => undefined

    await act(async () => root?.render(
      <HomeScreen
        onStudy={noop} onReviewedKanji={noop} onCompoundKanji={noop}
        onCompoundStudy={noop} onHiraganaStudy={noop} onKatakanaStudy={noop}
        onKanaReference={noop} onGame={noop} onSources={noop}
        onSettings={onSettings} language="en" unlockedCount={12}
      />,
    ))

    expect(container.textContent).toContain('What would you like to do today?')
    expect(container.textContent).toContain('12 of 2,578 kanji unlocked')
    const settings = [...container.querySelectorAll('button')]
      .find((button) => button.textContent?.includes('Settings'))!
    await act(async () => settings.click())
    expect(onSettings).toHaveBeenCalledOnce()
  })
})
