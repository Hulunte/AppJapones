import { describe, expect, it, vi } from 'vitest'
import { Kanji } from '../domain/kanji/Kanji'
import { createInitialProgress } from '../domain/progress/KanjiProgress'
import type {
  StudyPrompt,
  StudyResult,
  StudySession,
  StudyState,
  SubmitAnswerCommand,
} from './StudySession'
import { createStudySession } from './StudySession'

type Equal<Left, Right> =
  (<Value>() => Value extends Left ? 1 : 2) extends
  (<Value>() => Value extends Right ? 1 : 2)
    ? true
    : false

type Expect<Condition extends true> = Condition

describe('StudySession contract', () => {
  it('inicia con el kanji nuevo de mayor prioridad seleccionado por el motor', async () => {
    const lowerPriority = createKanji('menor-prioridad', 20, 1)
    const higherPriority = createKanji('mayor-prioridad', 90, 2)
    const getProgress = vi.fn(async () => undefined)
    const session = createStudySession({
      kanji: [lowerPriority, higherPriority],
      getProgress,
      persistence: { saveAnswerAndProgress: vi.fn() },
      createAnswerId: () => 'answer-1',
    })

    await expect(session.start(new Date(1_700_000_000_000))).resolves.toMatchObject({
      kanjiId: higherPriority.id,
      state: 'new',
      showKana: true,
      showRomaji: true,
      showMeaning: true,
    })
    expect(getProgress).toHaveBeenCalledTimes(2)
  })

  it.each(['new', 'kana', 'no-kana', 'review'] as const)(
    'acepta el estado válido %s en un prompt',
    (state) => {
      const prompt: StudyPrompt = {
        kanjiId: 'nich-hi',
        character: '日',
        targetReading: { kana: 'ひ' },
        state,
        showKana: false,
        showRomaji: false,
        showMeaning: false,
      }

      expect(prompt.state).toBe(state)
    },
  )

  it('puede representar un ejercicio con ayuda de kana', () => {
    const prompt: StudyPrompt = {
      kanjiId: 'nich-hi',
      character: '日',
      targetReading: { kana: 'ひ', romaji: 'hi' },
      meaningEs: 'día',
      state: 'kana',
      showKana: true,
      showRomaji: false,
      showMeaning: false,
    }

    expect(prompt).toMatchObject({
      state: 'kana',
      targetReading: { kana: 'ひ' },
      showKana: true,
      showRomaji: false,
      showMeaning: false,
    })
  })

  it('exporta un comando de respuesta con kanjiId y answer sin modificar sus espacios', () => {
    const command: SubmitAnswerCommand = {
      kanjiId: 'nich-hi',
      answer: '  hi  ',
    }

    expect(command).toEqual({ kanjiId: 'nich-hi', answer: '  hi  ' })
  })

  it('expone exactamente start, submit, next y end', async () => {
    type _SessionMethods = Expect<Equal<keyof StudySession, 'start' | 'submit' | 'next' | 'end'>>
    const session: StudySession = {
      async start(_now: Date): Promise<StudyPrompt | null> {
        return null
      },
      async submit(_command: SubmitAnswerCommand, _now: Date): Promise<StudyResult> {
        return { kanjiId: 'nich-hi', isCorrect: true, nextState: 'no-kana' }
      },
      async next(_now: Date): Promise<StudyPrompt | null> {
        return null
      },
      async end(now: Date) {
        return { state: 'completed' as const, completedAt: now.getTime(), activeKanjiId: null }
      },
    }

    expect(Object.keys(session)).toEqual(['start', 'submit', 'next', 'end'])
    await expect(session.start(new Date())).resolves.toBeNull()
  })

  it('exporta los tipos del contrato desde StudySession', () => {
    const state: StudyState = 'review'
    const result: StudyResult = {
      kanjiId: 'nich-hi',
      isCorrect: false,
      nextState: state,
    }

    expect(result.nextState).toBe('review')
  })

  it('persiste atómicamente un error y resuelve el resultado solo al terminar la persistencia', async () => {
    const kanji = createKanji()
    let completePersistence: () => void = () => undefined
    const saveAnswerAndProgress = vi.fn(() => new Promise<void>((resolve) => {
      completePersistence = resolve
    }))
    const session = createStudySession({
      kanji: [kanji],
      getProgress: async () => ({ ...createInitialProgress(kanji.id), state: 'kana' }),
      persistence: { saveAnswerAndProgress },
      createAnswerId: () => 'answer-1',
    })

    const resultPromise = session.submit({ kanjiId: kanji.id, answer: 'incorrecta' }, new Date(1_700_000_000_000))
    await Promise.resolve()

    expect(saveAnswerAndProgress).toHaveBeenCalledOnce()
    expect(saveAnswerAndProgress.mock.calls[0]?.[0]).toMatchObject({
      isCorrect: false,
      kanjiId: kanji.id,
      submittedAnswer: 'incorrecta',
    })
    expect(saveAnswerAndProgress.mock.calls[0]?.[1]).toMatchObject({
      state: 'kana',
      incorrectCount: 1,
      correctStreak: 0,
      nextReviewAt: 1_700_086_400_000,
    })

    let resolved = false
    void resultPromise.then(() => { resolved = true })
    await Promise.resolve()
    expect(resolved).toBe(false)

    completePersistence()
    await expect(resultPromise).resolves.toMatchObject({
      kanjiId: kanji.id,
      isCorrect: false,
      nextState: 'kana',
      nextReviewAt: 1_700_086_400_000,
      correctReading: 'hi',
      meaningEs: 'día',
    })
  })

  it('no resuelve un resultado ni deja un progreso parcial si la persistencia falla', async () => {
    const kanji = createKanji()
    const saveAnswerAndProgress = vi.fn(async () => {
      throw new Error('La transacción falló.')
    })
    const session = createStudySession({
      kanji: [kanji],
      getProgress: async () => ({ ...createInitialProgress(kanji.id), state: 'kana' }),
      persistence: { saveAnswerAndProgress },
      createAnswerId: () => 'answer-1',
    })

    await expect(
      session.submit({ kanjiId: kanji.id, answer: 'incorrecta' }, new Date(1_700_000_000_000)),
    ).rejects.toThrow('La transacción falló.')
    expect(saveAnswerAndProgress).toHaveBeenCalledOnce()
  })
})

function createKanji(id = 'nich-hi', priority = 50, learningOrder = 1): Kanji {
  return new Kanji({
    id,
    character: '日',
    targetReading: { kana: 'ひ', romaji: 'hi', acceptedEquivalents: [] },
    meaningEs: { text: 'día' },
    learningOrder,
    priority,
  })
}
