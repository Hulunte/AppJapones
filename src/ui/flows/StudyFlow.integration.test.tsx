// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { KanjiDataImportError } from '../../data/kanji/KanjiDataImporter'
import type { ProgressRepository } from '../../data/repositories/ProgressRepository'
import { Kanji } from '../../domain/kanji/Kanji'
import { createInitialProgress, type KanjiProgress } from '../../domain/progress/KanjiProgress'
import type { StudyPrompt, StudyResult, StudySession } from '../../learning/StudySession'
import { FirstExposureFlow } from './FirstExposureFlow'
import { StudyFlow } from './StudyFlow'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const firstKanji = new Kanji({
  id: 'nichi',
  character: '日',
  targetReading: { kana: 'ひ', romaji: 'hi', acceptedEquivalents: [] },
  meaningEs: { text: 'día' },
  learningOrder: 1,
  priority: 50,
})
const nextKanjiPrompt: StudyPrompt = {
  kanjiId: 'tsuki',
  character: '月',
  targetReading: { kana: 'つき' },
  state: 'kana',
  showKana: true,
  showRomaji: false,
  showMeaning: false,
}
const kanaPrompt: StudyPrompt = {
  kanjiId: firstKanji.id,
  character: firstKanji.character,
  targetReading: { kana: firstKanji.targetReading.kana },
  state: 'kana',
  showKana: true,
  showRomaji: false,
  showMeaning: false,
}
const noKanaPrompt: StudyPrompt = {
  ...kanaPrompt,
  state: 'no-kana',
  showKana: false,
}

let root: Root | undefined
let container: HTMLDivElement | undefined

afterEach(async () => {
  await act(async () => root?.unmount())
  container?.remove()
  root = undefined
  container = undefined
})

function StudyJourney({ repository, session }: { repository: ProgressRepository; session: StudySession }) {
  const [started, setStarted] = React.useState(false)

  return started
    ? <StudyFlow session={session} />
    : <FirstExposureFlow kanji={firstKanji} repository={repository} onStartKanaExercise={() => setStarted(true)} />
}

function click(element: Element) {
  element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

function enterAnswer(input: HTMLInputElement, answer: string) {
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  valueSetter?.call(input, answer)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('integración del flujo de estudio', () => {
  it('recorre primera exposición, kana, sin kana, resultado y siguiente ejercicio automáticamente', async () => {
    const progress = new Map<string, KanjiProgress>()
    const repository: ProgressRepository = {
      getAll: vi.fn(async () => [...progress.values()]),
      get: vi.fn(async (kanjiId: string) => progress.get(kanjiId)),
      save: vi.fn(async (item: KanjiProgress) => { progress.set(item.kanjiId, item) }),
    }
    const kanaResult: StudyResult = {
      kanjiId: firstKanji.id, isCorrect: true, nextState: 'no-kana', character: '日',
      targetReading: { romaji: 'hi' }, meaningEs: 'día',
    }
    const noKanaResult: StudyResult = { ...kanaResult, nextState: 'review' }
    let submittedAnswers = 0
    const submit = vi.fn(async () => {
      submittedAnswers += 1
      return submittedAnswers === 1 ? kanaResult : noKanaResult
    })
    const session: StudySession = {
      start: vi.fn(async () => kanaPrompt),
      submit,
      next: vi.fn()
        .mockResolvedValueOnce(noKanaPrompt)
        .mockResolvedValueOnce(nextKanjiPrompt),
      end: vi.fn(),
    }

    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await act(async () => root?.render(<StudyJourney repository={repository} session={session} />))

    expect(container.textContent).toContain('日')
    expect(container.textContent).toContain('ひ')
    expect(container.textContent).toContain('hi')
    await act(async () => click(container!.querySelector('button')!))
    await vi.waitFor(() => expect(container?.querySelector('input')).not.toBeNull())
    expect(repository.save).toHaveBeenCalledWith({ ...createInitialProgress(firstKanji.id), state: 'kana' })
    expect(container.textContent).toContain('ひ')

    await act(async () => {
      enterAnswer(container!.querySelector('input')!, 'hi')
      click(container!.querySelector('button')!)
    })
    await vi.waitFor(() => expect(container?.textContent).toContain('Respuesta correcta'))
    expect(session.submit).toHaveBeenCalledWith({ kanjiId: 'nichi', answer: 'hi' }, expect.any(Date))

    await act(async () => click(container!.querySelector('button')!))
    await vi.waitFor(() => expect(container?.querySelector('input')).not.toBeNull())
    expect(container?.textContent).toContain('日')
    expect(container?.textContent).not.toContain('ひ')

    await act(async () => {
      enterAnswer(container!.querySelector('input')!, 'hi')
      click(container!.querySelector('button')!)
    })
    await vi.waitFor(() => expect(container?.textContent).toContain('Respuesta correcta'))

    await act(async () => click(container!.querySelector('button')!))
    await vi.waitFor(() => expect(container?.textContent).toContain('月'))
    expect(container?.textContent).toContain('つき')
    expect(session.next).toHaveBeenCalledTimes(2)
  })

  it('captura un catálogo inválido sin iniciar un ejercicio ni mostrar detalles técnicos', async () => {
    const session: StudySession = {
      start: vi.fn().mockRejectedValue(new KanjiDataImportError([{
        index: 0, field: 'id', code: 'EMPTY_VALUE', message: 'C:\\datos\\catalogo.json stack secreto',
      }])),
      submit: vi.fn(), next: vi.fn(), end: vi.fn(),
    }
    await mount(<StudyFlow session={session} />)

    await vi.waitFor(() => expect(container?.querySelector('[role="alert"]')).not.toBeNull())
    expect(container?.querySelector('[role="alert"] p')?.textContent).toBe('No se pudieron cargar los datos de kanji.')
    expect(buttonNamed('Reintentar')).not.toBeNull()
    expect(container?.textContent).not.toContain('catalogo.json')
    expect(container?.textContent).not.toContain('stack')
    expect(session.submit).not.toHaveBeenCalled()
  })

  it('permite recuperar una sesión fallida o volver al inicio', async () => {
    const onBack = vi.fn()
    const session: StudySession = {
      start: vi.fn().mockRejectedValueOnce(new Error('NotFoundError: answerHistory')).mockResolvedValueOnce(kanaPrompt),
      submit: vi.fn(), next: vi.fn(), end: vi.fn(),
    }
    await mount(<StudyFlow session={session} onBack={onBack} />)

    await vi.waitFor(() => expect(container?.querySelector('[role="alert"] p')?.textContent).toBe('No se pudo recuperar la sesión.'))
    expect(buttonNamed('Volver a intentar')).not.toBeNull()
    expect(buttonNamed('Volver al inicio')).not.toBeNull()
    expect(container?.textContent).not.toContain('answerHistory')

    await act(async () => click(buttonNamed('Volver al inicio')!))
    expect(onBack).toHaveBeenCalledOnce()
    await act(async () => click(buttonNamed('Volver a intentar')!))
    await vi.waitFor(() => expect(container?.querySelector('input')).not.toBeNull())
    expect(session.start).toHaveBeenCalledTimes(2)
  })

  it('conserva ejercicio y respuesta, y no muestra resultado hasta guardar al reintentar', async () => {
    const result: StudyResult = {
      kanjiId: firstKanji.id, isCorrect: true, nextState: 'no-kana', character: '日',
      targetReading: { romaji: 'hi' }, meaningEs: 'día', submittedAnswer: 'hi',
    }
    const session: StudySession = {
      start: vi.fn().mockResolvedValue(kanaPrompt),
      submit: vi.fn().mockRejectedValueOnce(new Error('ConstraintError stack')).mockResolvedValueOnce(result),
      next: vi.fn(), end: vi.fn(),
    }
    await mount(<StudyFlow session={session} />)
    await vi.waitFor(() => expect(container?.querySelector('input')).not.toBeNull())

    await act(async () => {
      enterAnswer(container!.querySelector('input')!, 'hi')
      click(buttonNamed('Responder')!)
    })
    await vi.waitFor(() => expect(container?.querySelector('[role="alert"] p')?.textContent).toBe('No se pudo guardar tu progreso. Inténtalo de nuevo.'))
    expect((container?.querySelector('input') as HTMLInputElement).value).toBe('hi')
    expect(container?.textContent).not.toContain('Respuesta correcta')
    expect(container?.textContent).not.toContain('ConstraintError')

    await act(async () => click(buttonNamed('Reintentar')!))
    await vi.waitFor(() => expect(container?.textContent).toContain('Respuesta correcta'))
    expect(session.submit).toHaveBeenCalledTimes(2)
    expect(vi.mocked(session.submit).mock.calls[1]?.[0]).toEqual(vi.mocked(session.submit).mock.calls[0]?.[0])
  })

  it('muestra una salida segura y diagnostica sólo un código ante una pantalla imposible', async () => {
    const onDiagnostic = vi.fn()
    const onBack = vi.fn()
    const session: StudySession = {
      start: vi.fn().mockResolvedValue({ ...kanaPrompt, state: 'new' }),
      submit: vi.fn(), next: vi.fn(), end: vi.fn(),
    }
    await mount(<StudyFlow session={session} onBack={onBack} onDiagnostic={onDiagnostic} />)

    await vi.waitFor(() => expect(container?.querySelector('[role="alert"] p')?.textContent).toBe('No hay un ejercicio disponible.'))
    expect(buttonNamed('Volver al inicio')).not.toBeNull()
    expect(onDiagnostic).toHaveBeenCalledWith('STUDY_EXERCISE_UNAVAILABLE')
    expect(onDiagnostic).toHaveBeenCalledWith(expect.not.stringContaining(firstKanji.id))
  })
})

async function mount(node: React.ReactNode): Promise<void> {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root?.render(node))
}

function buttonNamed(name: string): HTMLButtonElement | null {
  return [...(container?.querySelectorAll('button') ?? [])]
    .find((button) => button.textContent === name) as HTMLButtonElement | undefined ?? null
}
