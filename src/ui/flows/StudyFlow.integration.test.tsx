// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KanjiDataImportError } from '../../data/kanji/KanjiDataImporter'
import { IndexedDbProgressRepository } from '../../data/repositories/IndexedDbProgressRepository'
import { IndexedDbStudyRepository } from '../../data/repositories/IndexedDbStudyRepository'
import type { ProgressRepository } from '../../data/repositories/ProgressRepository'
import { Kanji } from '../../domain/kanji/Kanji'
import { createInitialProgress } from '../../domain/progress/KanjiProgress'
import { DefaultStudySession } from '../../learning/DefaultStudySession'
import { createReviewEngine } from '../../learning/ReviewEngine'
import { createSeededRandomSource } from '../../learning/selectNextKanji'
import type { StudyPrompt, StudyResult, StudySession } from '../../learning/StudySession'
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
const secondKanji = new Kanji({
  id: 'tsuki',
  character: '月',
  targetReading: { kana: 'つき', romaji: 'tsuki', acceptedEquivalents: [] },
  meaningEs: { text: 'luna' },
  learningOrder: 2,
  priority: 50,
})
const kanaPrompt: StudyPrompt = {
  kanjiId: firstKanji.id,
  character: firstKanji.character,
  targetReading: { kana: firstKanji.targetReading.kana },
  state: 'kana',
  showKana: true,
  showRomaji: false,
  showMeaning: false,
}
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

function createRepository(): ProgressRepository {
  return {
    getAll: vi.fn().mockResolvedValue([]),
    get: vi.fn().mockResolvedValue(undefined),
    save: vi.fn().mockResolvedValue(undefined),
  }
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
  it('integra la primera exposición del siguiente kanji y persiste su estado kana sin duplicar respuestas', async () => {
    const kanji = [firstKanji, secondKanji]
    const progressRepository = new IndexedDbProgressRepository()
    const studyRepository = new IndexedDbStudyRepository()
    const catalog = {
      list: async () => kanji,
      getById: async (kanjiId: string) => kanji.find((item) => item.id === kanjiId),
    }
    const session = new DefaultStudySession({
      catalog,
      progressRepository,
      studyRepository,
      reviewEngine: createReviewEngine(createSeededRandomSource(0)),
      answerIdGenerator: {
        next: ({ sequence }) => `answer-${sequence}`,
      },
    })
    const onDiagnostic = vi.fn()
    await progressRepository.save({ ...createInitialProgress(firstKanji.id), state: 'kana' })

    await mount(
      <StudyFlow
        session={session}
        kanji={kanji}
        repository={progressRepository}
        onDiagnostic={onDiagnostic}
      />,
    )
    await waitFor(() => expect(container?.querySelector('input')).not.toBeNull())
    expect(buttonNamed('Volver al inicio')).not.toBeNull()

    await act(async () => {
      enterAnswer(container!.querySelector('input')!, 'hi')
      click(buttonNamed('Responder')!)
    })
    await waitFor(() => expect(container?.textContent).toContain('Respuesta correcta'))

    await act(async () => click(buttonNamed('Continuar')!))
    await waitFor(() => expect(container?.textContent).toContain('Kanji nuevo'))
    expect(container?.textContent).toContain('月')
    expect(container?.textContent).toContain('つき')
    expect(container?.textContent).toContain('tsuki')
    expect(container?.textContent).toContain('luna')
    expect(buttonNamed('Volver al inicio')).not.toBeNull()

    await act(async () => click(buttonNamed('Continuar')!))
    await waitFor(() => expect(container?.querySelector('input')).not.toBeNull())
    expect(container?.textContent).toContain('月')
    expect(container?.textContent).toContain('つき')
    expect(buttonNamed('Volver al inicio')).not.toBeNull()
    await expect(progressRepository.get(secondKanji.id)).resolves.toEqual({
      ...createInitialProgress(secondKanji.id),
      state: 'kana',
    })

    await expect(studyRepository.getAll()).resolves.toHaveLength(1)
    expect(container?.textContent).not.toContain('No hay un ejercicio disponible.')
    expect(onDiagnostic).not.toHaveBeenCalledWith('STUDY_EXERCISE_UNAVAILABLE')
  })

  it('recomienda descansar tras un error sin impedir que la persona continúe', async () => {
    const result: StudyResult = {
      kanjiId: firstKanji.id,
      character: firstKanji.character,
      submittedAnswer: 'mal',
      correctReading: 'hi',
      meaningEs: 'día',
      isCorrect: false,
      nextState: 'kana',
      nextReviewAt: Date.now() + 86_400_000,
    }
    const session: StudySession = {
      start: vi.fn().mockResolvedValue(kanaPrompt),
      submit: vi.fn().mockResolvedValue(result),
      next: vi.fn().mockResolvedValue({
        ...kanaPrompt,
        kanjiId: secondKanji.id,
        character: secondKanji.character,
        targetReading: { kana: secondKanji.targetReading.kana },
      }),
      end: vi.fn().mockResolvedValue({ state: 'completed', completedAt: Date.now(), activeKanjiId: null }),
    }
    const onBack = vi.fn()
    await mount(<StudyFlow session={session} kanji={[firstKanji, secondKanji]} repository={createRepository()} onBack={onBack} />)
    await waitFor(() => expect(container?.querySelector('input')).not.toBeNull())

    await act(async () => {
      enterAnswer(container!.querySelector('input')!, 'mal')
      click(buttonNamed('Responder')!)
    })
    await waitFor(() => expect(container?.textContent).toContain('Un error puede ser una buena señal para tomar un descanso.'))
    expect(buttonNamed('Volver al inicio')).not.toBeNull()
    expect(buttonNamed('Seguir practicando')).not.toBeNull()

    await act(async () => click(buttonNamed('Seguir practicando')!))
    await waitFor(() => expect(container?.querySelector('input')).not.toBeNull())
    expect(container?.textContent).toContain(secondKanji.character)
    expect(session.next).toHaveBeenCalledOnce()

    await act(async () => click(buttonNamed('Volver al inicio')!))
    expect(session.end).toHaveBeenCalledOnce()
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('captura un catálogo inválido sin iniciar un ejercicio ni mostrar detalles técnicos', async () => {
    const session: StudySession = {
      start: vi.fn().mockRejectedValue(new KanjiDataImportError([{
        index: 0, field: 'id', code: 'EMPTY_VALUE', message: 'C:\\datos\\catalogo.json stack secreto',
      }])),
      submit: vi.fn(), next: vi.fn(), end: vi.fn(),
    }
    await mount(<StudyFlow session={session} kanji={[firstKanji]} repository={createRepository()} />)

    await waitFor(() => expect(container?.querySelector('[role="alert"]')).not.toBeNull())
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
    await mount(<StudyFlow session={session} kanji={[firstKanji]} repository={createRepository()} onBack={onBack} />)

    await waitFor(() => expect(container?.querySelector('[role="alert"] p')?.textContent).toBe('No se pudo recuperar la sesión.'))
    expect(buttonNamed('Volver a intentar')).not.toBeNull()
    expect(buttonNamed('Volver al inicio')).not.toBeNull()
    expect(container?.textContent).not.toContain('answerHistory')

    await act(async () => click(buttonNamed('Volver al inicio')!))
    expect(onBack).toHaveBeenCalledOnce()
    await act(async () => click(buttonNamed('Volver a intentar')!))
    await waitFor(() => expect(container?.querySelector('input')).not.toBeNull())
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
    await mount(<StudyFlow session={session} kanji={[firstKanji]} repository={createRepository()} />)
    await waitFor(() => expect(container?.querySelector('input')).not.toBeNull())

    await act(async () => {
      enterAnswer(container!.querySelector('input')!, 'hi')
      click(buttonNamed('Responder')!)
    })
    await waitFor(() => expect(container?.querySelector('[role="alert"] p')?.textContent).toBe('No se pudo guardar tu progreso. Inténtalo de nuevo.'))
    expect((container?.querySelector('input') as HTMLInputElement).value).toBe('hi')
    expect(container?.textContent).not.toContain('Respuesta correcta')
    expect(container?.textContent).not.toContain('ConstraintError')

    await act(async () => click(buttonNamed('Reintentar')!))
    await waitFor(() => expect(container?.textContent).toContain('Respuesta correcta'))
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
    await mount(<StudyFlow session={session} kanji={[]} repository={createRepository()} onBack={onBack} onDiagnostic={onDiagnostic} />)

    await waitFor(() => expect(container?.querySelector('[role="alert"] p')?.textContent).toBe('No hay un ejercicio disponible.'))
    expect(buttonNamed('Volver al inicio')).not.toBeNull()
    expect(onDiagnostic).toHaveBeenCalledWith('STUDY_EXERCISE_UNAVAILABLE')
    expect(onDiagnostic).toHaveBeenCalledWith(expect.not.stringContaining(firstKanji.id))

    await act(async () => click(buttonNamed('Volver al inicio')!))
    expect(onBack).toHaveBeenCalledOnce()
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
