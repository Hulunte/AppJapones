import { describe, expect, it } from 'vitest'
import type {
  StudyPrompt,
  StudyResult,
  StudySession,
  StudyState,
  SubmitAnswerCommand,
} from './StudySession'

type Equal<Left, Right> =
  (<Value>() => Value extends Left ? 1 : 2) extends
  (<Value>() => Value extends Right ? 1 : 2)
    ? true
    : false

type Expect<Condition extends true> = Condition

describe('StudySession contract', () => {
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

  it('expone exactamente start, submit y next', async () => {
    type _SessionMethods = Expect<Equal<keyof StudySession, 'start' | 'submit' | 'next'>>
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
    }

    expect(Object.keys(session)).toEqual(['start', 'submit', 'next'])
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
})
