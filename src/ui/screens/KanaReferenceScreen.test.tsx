// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { KanaReferenceScreen } from './KanaReferenceScreen'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined

afterEach(async () => {
  await act(async () => root?.unmount())
  document.body.replaceChildren()
  root = undefined
})

describe('KanaReferenceScreen', () => {
  it('muestra ambos catálogos completos y sus notas contextuales', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await act(async () => root?.render(
      <KanaReferenceScreen onPracticeHiragana={vi.fn()} onPracticeKatakana={vi.fn()} onBack={vi.fn()} />,
    ))

    expect(container.querySelectorAll('.kana-reference__cell')).toHaveLength(208)
    expect(container.textContent).toContain('Hiragana')
    expect(container.textContent).toContain('Katakana')
    expect(container.textContent).toContain('きゃ')
    expect(container.textContent).toContain('キャ')
    expect(container.textContent).toContain('duplica la consonante siguiente')
  })
})
