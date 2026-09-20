// @vitest-environment jsdom
import 'fake-indexeddb/auto'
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
  await deleteDatabase()
})

afterEach(async () => {
  await act(async () => root?.unmount())
  container?.remove()
  root = undefined
  container = undefined
  await deleteDatabase()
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
      reviewEngine: createReviewEngine(),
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
    await vi.waitFor(() => expect(container?.querySelector('input')).not.toBeNull())

    await act(async () => {
      enterAnswer(container!.querySelector('input')!, 'hi')
      click(buttonNamed('Responder')!)
    })
    await vi.waitFor(() => expect(container?.textContent).toContain('Respuesta correcta'))

    await act(async () => click(buttonNamed('Continuar')!))
    await vi.waitFor(() => expect(container?.textContent).toContain('Kanji nuevo'))
    expect(container?.textContent).toContain('月')
    expect(container?.textContent).toContain('つき')
    expect(container?.textContent).toContain('tsuki')
    expect(container?.textContent).toContain('luna')

    await act(async () => click(buttonNamed('Continuar')!))
    await vi.waitFor(() => expect(container?.querySelector('input')).not.toBeNull())
    expect(container?.textContent).toContain('月')
    expect(container?.textContent).toContain('つき')
    await expect(progressRepository.get(secondKanji.id)).resolves.toEqual({
      ...createInitialProgress(secondKanji.id),
      state: 'kana',
    })

    await expect(studyRepository.getAll()).resolves.toHaveLength(1)
    expect(container?.textContent).not.toContain('No hay un ejercicio disponible.')
    expect(onDiagnostic).not.toHaveBeenCalledWith('STUDY_EXERCISE_UNAVAILABLE')
  })

  it('captura un catálogo inválido sin iniciar un ejercicio ni mostrar detalles técnicos', async () => {
    const session: StudySession = {
      start: vi.fn().mockRejectedValue(new KanjiDataImportError([{
        index: 0, field: 'id', code: 'EMPTY_VALUE', message: 'C:\\datos\\catalogo.json stack secreto',
      }])),
      submit: vi.fn(), next: vi.fn(), end: vi.fn(),
    }
    await mount(<StudyFlow session={session} kanji={[firstKanji]} repository={createRepository()} />)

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
    await mount(<StudyFlow session={session} kanji={[firstKanji]} repository={createRepository()} onBack={onBack} />)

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
    await mount(<StudyFlow session={session} kanji={[firstKanji]} repository={createRepository()} />)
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
    await mount(<StudyFlow session={session} kanji={[]} repository={createRepository()} onBack={onBack} onDiagnostic={onDiagnostic} />)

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

function deleteDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase('app-japones')
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('No se pudo borrar la base de prueba.'))
  })
}
