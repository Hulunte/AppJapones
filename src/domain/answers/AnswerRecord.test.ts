import { describe, expect, it } from 'vitest'
import { createAnswerRecord, deserializeAnswerRecord } from './AnswerRecord'

const validRecord = {
  id: 'answer-1',
  kanjiId: '日',
  submittedAnswer: '  nichi  ',
  isCorrect: true,
  answeredAt: 1_700_000_000_000,
  learningState: 'kana' as const,
}

describe('AnswerRecord', () => {
  it('crea un registro inmutable y elimina espacios de la respuesta', () => {
    const record = createAnswerRecord(validRecord)

    expect(record).toEqual({ ...validRecord, submittedAnswer: 'nichi' })
    expect(Object.isFrozen(record)).toBe(true)
  })

  it.each([
    { ...validRecord, id: '' },
    { ...validRecord, id: '   ' },
    { ...validRecord, kanjiId: '' },
    { ...validRecord, submittedAnswer: 3 },
    { ...validRecord, isCorrect: 'true' },
    { ...validRecord, answeredAt: 0 },
    { ...validRecord, answeredAt: 1.5 },
    { ...validRecord, learningState: 'finished' },
  ])('rechaza campos inválidos: %o', (input) => {
    expect(() => createAnswerRecord(input as never)).toThrow()
  })

  it('acepta respuestas vacías y solo los estados permitidos', () => {
    for (const learningState of ['new', 'kana', 'no-kana', 'review'] as const) {
      expect(createAnswerRecord({ ...validRecord, submittedAnswer: '   ', learningState })).toMatchObject({
        submittedAnswer: '',
        learningState,
      })
    }
  })

  it('deserializa validando todos los campos', () => {
    expect(deserializeAnswerRecord(validRecord)).toEqual({ ...validRecord, submittedAnswer: 'nichi' })
    expect(() => deserializeAnswerRecord(null)).toThrow()
  })
})
