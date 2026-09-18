import { describe, expect, it, vi } from 'vitest'
import type { StudyPrompt, StudySession } from '../../learning/StudySession'
import { createEndSessionHandler, createNextExerciseHandler } from './StudyFlow'

const nextPrompt: StudyPrompt = {
  kanjiId: 'nichi',
  character: '日',
  targetReading: { kana: 'ひ', romaji: 'hi' },
  state: 'kana',
  showKana: true,
  showRomaji: false,
  showMeaning: false,
}

function createSession(next: StudySession['next']): StudySession {
  return { start: vi.fn(), submit: vi.fn(), next, end: vi.fn() }
}

describe('StudyFlow', () => {
  it('avanza del resultado al siguiente ejercicio sin registrar otra respuesta', async () => {
    const session = createSession(vi.fn<StudySession['next']>().mockResolvedValue(nextPrompt))
    const onPrompt = vi.fn()
    const onComplete = vi.fn()
    const handler = createNextExerciseHandler({
      session, now: () => new Date(1), onPrompt, onComplete, onError: vi.fn(), onPendingChange: vi.fn(),
    })

    await handler()

    expect(session.next).toHaveBeenCalledOnce()
    expect(session.submit).not.toHaveBeenCalled()
    expect(onPrompt).toHaveBeenCalledWith(nextPrompt)
    expect(onComplete).not.toHaveBeenCalled()
  })

  it('deshabilita el avance lógico mientras next está pendiente y sólo lo invoca una vez', async () => {
    let resolveNext: (prompt: StudyPrompt | null) => void = () => undefined
    const session = createSession(vi.fn<StudySession['next']>(() => new Promise((resolve) => { resolveNext = resolve })))
    const onPendingChange = vi.fn()
    const handler = createNextExerciseHandler({
      session, now: () => new Date(1), onPrompt: vi.fn(), onComplete: vi.fn(), onError: vi.fn(), onPendingChange,
    })

    const firstClick = handler()
    const secondClick = handler()
    expect(session.next).toHaveBeenCalledOnce()
    expect(onPendingChange).toHaveBeenCalledWith(true)

    resolveNext(nextPrompt)
    await Promise.all([firstClick, secondClick])

    expect(onPendingChange).toHaveBeenLastCalledWith(false)
  })

  it('muestra error y permite reintentar si next falla', async () => {
    const session = createSession(
      vi.fn<StudySession['next']>().mockRejectedValueOnce(new Error('fallo')).mockResolvedValueOnce(nextPrompt),
    )
    const onPrompt = vi.fn()
    const onError = vi.fn()
    const handler = createNextExerciseHandler({
      session, now: () => new Date(1), onPrompt, onComplete: vi.fn(), onError, onPendingChange: vi.fn(),
    })

    await handler()
    await handler()

    expect(onError).toHaveBeenCalledOnce()
    expect(session.next).toHaveBeenCalledTimes(2)
    expect(onPrompt).toHaveBeenCalledWith(nextPrompt)
  })

  it('finaliza la sesión si next no encuentra otro ejercicio', async () => {
    const onComplete = vi.fn()
    const handler = createNextExerciseHandler({
      session: createSession(vi.fn<StudySession['next']>().mockResolvedValue(null)), now: () => new Date(1), onPrompt: vi.fn(), onComplete, onError: vi.fn(), onPendingChange: vi.fn(),
    })

    await handler()

    expect(onComplete).toHaveBeenCalledOnce()
  })

  it('finaliza explícitamente y navega a la pantalla final sin cargar otro ejercicio', async () => {
    const session = createSession(vi.fn())
    vi.mocked(session.end).mockResolvedValue({ state: 'completed', completedAt: 1, activeKanjiId: 'nichi' })
    const onComplete = vi.fn()
    const handler = createEndSessionHandler({
      session, now: () => new Date(1), onComplete, onError: vi.fn(), onPendingChange: vi.fn(),
    })

    await handler()

    expect(session.end).toHaveBeenCalledWith(new Date(1))
    expect(session.next).not.toHaveBeenCalled()
    expect(onComplete).toHaveBeenCalledOnce()
  })

  it('evita finalizar dos veces mientras end está pendiente', async () => {
    let finish: () => void = () => undefined
    const session = createSession(vi.fn())
    vi.mocked(session.end).mockImplementation(() => new Promise((resolve) => { finish = () => resolve({ state: 'completed', completedAt: 1, activeKanjiId: null }) }))
    const onPendingChange = vi.fn()
    const handler = createEndSessionHandler({
      session, now: () => new Date(1), onComplete: vi.fn(), onError: vi.fn(), onPendingChange,
    })

    const first = handler()
    const second = handler()
    expect(session.end).toHaveBeenCalledOnce()
    finish()
    await Promise.all([first, second])
    expect(onPendingChange).toHaveBeenLastCalledWith(false)
  })
})
