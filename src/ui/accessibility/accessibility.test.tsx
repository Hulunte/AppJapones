// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import axe from 'axe-core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Kanji } from '../../domain/kanji/Kanji'
import { compoundWords } from '../../data/compounds/CompoundCatalog'
import type { StudyPrompt, StudyResult } from '../../learning/StudySession'
import { RomajiInput } from '../components/RomajiInput'
import { CorrectAnswerResult } from '../screens/CorrectAnswerResult'
import { FirstExposureScreen } from '../screens/FirstExposureScreen'
import { IncorrectAnswerResult } from '../screens/IncorrectAnswerResult'
import { KanaExerciseScreen } from '../screens/KanaExerciseScreen'
import { NoKanaExerciseScreen } from '../screens/NoKanaExerciseScreen'
import { OnboardingScreen } from '../screens/OnboardingScreen'
import { ProgressScreen } from '../screens/ProgressScreen'
import { StudyCompleteScreen } from '../screens/StudyCompleteScreen'
import { CompoundStudyFlow } from '../flows/CompoundStudyFlow'
import { KanjiGameScreen } from '../screens/KanjiGameScreen'
import { KanaStudyFlow } from '../flows/KanaStudyFlow'
import { KanaReferenceScreen } from '../screens/KanaReferenceScreen'
import { HomeScreen } from '../screens/HomeScreen'
import { hiragana } from '../../data/kana/KanaCatalog'
import { emptyGameStats } from '../../data/repositories/GameRepository'
import type { KanaProgressRepository } from '../../data/repositories/KanaProgressRepository'
import type { GameContent } from '../../game/KanjiGameEngine'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const kanji = new Kanji({
  id: 'nichi', character: '日', targetReading: { kana: 'ひ', romaji: 'hi', acceptedEquivalents: [] },
  meaningEs: { text: 'día' }, learningOrder: 1, priority: 1,
})
const kanaPrompt: StudyPrompt = {
  kanjiId: 'nichi', character: '日', targetReading: { kana: 'ひ' }, state: 'kana',
  showKana: true, showRomaji: false, showMeaning: false,
}
const noKanaPrompt: StudyPrompt = { ...kanaPrompt, state: 'no-kana', showKana: false }
const correctResult: StudyResult = {
  kanjiId: 'nichi', isCorrect: true, nextState: 'review', character: '日',
  targetReading: { romaji: 'hi' }, meaningEs: 'día',
}
const incorrectResult: StudyResult = {
  kanjiId: 'nichi', isCorrect: false, nextState: 'kana', character: '日', submittedAnswer: 'ni',
  correctReading: 'hi', meaningEs: 'día', nextReviewAt: 1_700_000_000_000,
}
const gamePool: readonly GameContent[] = [{
  id: 'kanji:nichi', kind: 'kanji', display: kanji.character,
  targetReading: kanji.targetReading, meaning: kanji.meaningEs.displayText,
}]
const emptyKanaRepository: KanaProgressRepository = {
  async getAll() { return [] },
  async save() { return undefined },
}

let root: Root | undefined
let container: HTMLDivElement | undefined

afterEach(async () => {
  await act(async () => root?.unmount())
  container?.remove()
  root = undefined
  container = undefined
})

async function renderAndCheck(element: React.ReactNode) {
  document.documentElement.lang = 'es'
    document.title = 'MizuKanji — Japonés que permanece'
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root?.render(element))

  const results = await axe.run(container, {
    rules: {
      // jsdom no implementa el canvas que usa axe para medir contraste.
      'color-contrast': { enabled: false },
    },
  })
  const blockingViolations = results.violations.filter(({ impact }) => impact === 'critical' || impact === 'serious')
  expect(blockingViolations).toEqual([])
  return container
}

describe('accesibilidad de las pantallas de estudio y progreso', () => {
  it.each([
    ['primera exposición', <FirstExposureScreen kanji={kanji} onContinue={vi.fn()} />],
    ['ejercicio con kana', <KanaExerciseScreen prompt={kanaPrompt} onSubmit={vi.fn()} />],
    ['ejercicio sin kana', <NoKanaExerciseScreen prompt={noKanaPrompt} onSubmit={vi.fn()} onResult={vi.fn()} />],
    ['resultado correcto', <CorrectAnswerResult result={correctResult} onContinue={vi.fn()} />],
    ['resultado incorrecto', <IncorrectAnswerResult result={incorrectResult} onContinue={vi.fn()} />],
    ['sesión completa', <StudyCompleteScreen onBackToSummary={vi.fn()} />],
    ['onboarding', <OnboardingScreen onStart={vi.fn()} />],
    ['progreso', <ProgressScreen summary={{ masteredCount: 1, learningCount: 2, pendingReviewsCount: 3, totalErrors: 4 }} />],
    ['entrada romaji', <RomajiInput value="" onChange={vi.fn()} onSubmit={vi.fn()} />],
    ['estudio de palabras compuestas', <CompoundStudyFlow words={compoundWords} onBack={vi.fn()} />],
    ['modo juego', <KanjiGameScreen pool={gamePool} stats={emptyGameStats} onGameOver={vi.fn()} onBack={vi.fn()} />],
    ['práctica de hiragana', <KanaStudyFlow script="hiragana" entries={hiragana} repository={emptyKanaRepository} onBack={vi.fn()} onOpenReference={vi.fn()} />],
    ['tablas de kana', <KanaReferenceScreen onPracticeHiragana={vi.fn()} onPracticeKatakana={vi.fn()} onBack={vi.fn()} />],
    ['menú principal', <HomeScreen onStudy={vi.fn()} onReviewedKanji={vi.fn()} onCompoundKanji={vi.fn()} onCompoundStudy={vi.fn()} onHiraganaStudy={vi.fn()} onKatakanaStudy={vi.fn()} onKanaReference={vi.fn()} onGame={vi.fn()} onSources={vi.fn()} unlockedCount={10} />],
  ])('no presenta violaciones graves o críticas: %s', async (_name, element) => {
    await renderAndCheck(element)
  }, 15_000)

  it('asocia la etiqueta, conserva el orden visual de tabulación y permite activar el botón con teclado', async () => {
    const onSubmit = vi.fn()
    const screen = await renderAndCheck(<KanaExerciseScreen prompt={kanaPrompt} onSubmit={onSubmit} />)
    const input = screen.querySelector('input')
    const button = screen.querySelector('.primary-button') as HTMLButtonElement | null
    const focusableElements = Array.from(
      screen.querySelectorAll<HTMLElement>('a[href], input:not([disabled]), button:not([disabled])'),
    )

    expect(input?.labels?.[0]?.textContent).toBe('Escribe la lectura en romaji')
    expect(input?.tabIndex).toBe(0)
    expect(button?.tabIndex).toBe(0)
    expect(focusableElements.map((element) => element.textContent?.trim())).toEqual([
      'Saltar al contenido principal',
      '',
      'Responder',
      'Estudio●',
    ])
    input?.focus()
    expect(document.activeElement).toBe(input)
    button?.focus()
    expect(document.activeElement).toBe(button)
    await act(async () => {
      button?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('define foco visible para la entrada y la acción primaria mediante los tokens visuales', () => {
    const studyCss = readFileSync('src/ui/screens/StudyScreens.css', 'utf8')
    const componentsCss = readFileSync('src/ui/components/ReusableComponents.css', 'utf8')

    expect(studyCss).toContain('.study-screen__action .romaji-input:focus-visible')
    expect(studyCss).toContain('box-shadow: var(--focus-ring)')
    expect(componentsCss).toContain('.primary-button:focus-visible')
    expect(componentsCss).toContain('box-shadow: var(--focus-ring)')
  })

  it('expone los anuncios informativos y de error con sus roles accesibles', async () => {
    const screen = await renderAndCheck(<IncorrectAnswerResult result={incorrectResult} onContinue={vi.fn()} />)
    expect(screen.querySelector('[role="alert"]')?.textContent).toContain('Respuesta incorrecta')
    expect(screen.querySelector('[role="status"]')).not.toBeNull()
  })
})
