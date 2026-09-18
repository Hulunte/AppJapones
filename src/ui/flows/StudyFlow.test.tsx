import { describe, expect, it, vi } from 'vitest'
import type { StudyPrompt, StudySession } from '../../learning/StudySession'
import { createNextExerciseHandler } from './StudyFlow'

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
  return { start: vi.fn(), submit: vi.fn(), next }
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
})
