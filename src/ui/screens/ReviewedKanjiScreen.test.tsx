// @vitest-environment jsdom
import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Kanji } from '../../domain/kanji/Kanji'
import type { KanjiProgress } from '../../domain/progress/KanjiProgress'
import { ReviewedKanjiScreen } from './ReviewedKanjiScreen'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined

afterEach(async () => {
  await act(async () => root?.unmount())
  document.body.replaceChildren()
  root = undefined
})

describe('ReviewedKanjiScreen', () => {
  it('muestra solo kanji respondidos con todas sus traducciones', async () => {
    const onBack = vi.fn()
    const onStudy = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)

    await act(async () => root?.render(
      <ReviewedKanjiScreen
        kanji={[kanji('日', 'día', ['sol']), kanji('月', 'luna', ['mes'])]}
        progress={[progress('日', 1), progress('月', 0)]}
        onStudy={onStudy}
        onBack={onBack}
      />,
    ))

    expect(container.textContent).toContain('día, sol')
    expect(container.textContent).not.toContain('luna, mes')

    const backButtons = Array.from(container.querySelectorAll('button'))
      .filter((button) => button.textContent === 'Volver al inicio')
    const studyButtons = Array.from(container.querySelectorAll('button'))
      .filter((button) => button.textContent === 'Estudiar kanji')
    expect(backButtons).toHaveLength(2)
    expect(studyButtons).toHaveLength(2)

    await act(async () => backButtons[0]?.click())
    await act(async () => studyButtons[0]?.click())
    expect(onBack).toHaveBeenCalledOnce()
    expect(onStudy).toHaveBeenCalledOnce()
  })
})

function kanji(character: string, text: string, alternatives: string[]): Kanji {
  return new Kanji({
    id: character,
    character,
    targetReading: { kana: 'ひ', romaji: 'hi', acceptedEquivalents: [] },
    meaningEs: { text, alternatives },
    learningOrder: character === '日' ? 1 : 2,
    priority: 50,
  })
}

function progress(kanjiId: string, answers: number): KanjiProgress {
  return {
    kanjiId,
    state: 'kana',
    correctCount: answers,
    incorrectCount: 0,
    correctStreak: answers,
    incorrectStreak: 0,
    lastReviewedAt: answers > 0 ? 1 : null,
    nextReviewAt: answers > 0 ? 2 : null,
  }
}
