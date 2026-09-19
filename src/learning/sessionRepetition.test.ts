import { describe, expect, it } from 'vitest'
import { Kanji } from '../domain/kanji/Kanji'
import {
  filterUnnecessaryRepetitions,
  SessionRepetitionError,
  type SessionAnswer,
  type SessionSelection,
} from './sessionRepetition'

const now = 1_700_000_000_000

function createKanji(id: string): Kanji {
  return new Kanji({
    id,
    character: `字${id}`,
    targetReading: { kana: 'じ', romaji: 'ji', acceptedEquivalents: [] },
    meaningEs: { text: 'carácter' },
    learningOrder: 1,
    priority: 50,
  })
}

describe('filterUnnecessaryRepetitions', () => {
  it('conserva un kanji que no se ha repetido', () => {
    const fresh = createKanji('nuevo')

    expect(filterUnnecessaryRepetitions([fresh], [], [], now)).toEqual([fresh])
  })

  it('filtra un kanji presente en las tres últimas selecciones', () => {
    const blocked = createKanji('bloqueado')
    const available = createKanji('disponible')
    const selections: SessionSelection[] = [
      { kanjiId: 'antiguo', selectedAt: now - 4, sequence: 1 },
      { kanjiId: 'bloqueado', selectedAt: now - 3, sequence: 2 },
      { kanjiId: 'reciente-uno', selectedAt: now - 2, sequence: 3 },
      { kanjiId: 'reciente-dos', selectedAt: now - 1, sequence: 4 },
    ]

    expect(filterUnnecessaryRepetitions([blocked, available], selections, [], now)).toEqual([available])
  })

  it('permite repetir un kanji con un error reciente', () => {
    const repeated = createKanji('repetido')
    const answers: SessionAnswer[] = [
      { kanjiId: 'repetido', isCorrect: false, answeredAt: now - 10 * 60 * 1000, sequence: 1 },
    ]

    expect(
      filterUnnecessaryRepetitions(
        [repeated],
        [{ kanjiId: 'repetido', selectedAt: now - 1, sequence: 1 }],
        answers,
        now,
      ),
    ).toEqual([repeated])
  })

  it('no permite repetir un kanji cuyo error queda fuera de diez minutos', () => {
    const repeated = createKanji('repetido')
    const alternative = createKanji('alternativa')

    expect(
      filterUnnecessaryRepetitions(
        [repeated, alternative],
        [{ kanjiId: 'repetido', selectedAt: now - 1, sequence: 1 }],
        [{ kanjiId: 'repetido', isCorrect: false, answeredAt: now - 10 * 60 * 1000 - 1, sequence: 1 }],
        now,
      ),
    ).toEqual([alternative])
  })

  it('devuelve todos los candidatos cuando no hay alternativas', () => {
    const first = createKanji('primero')
    const second = createKanji('segundo')

    expect(
      filterUnnecessaryRepetitions(
        [first, second],
        [
          { kanjiId: 'primero', selectedAt: now - 1, sequence: 1 },
          { kanjiId: 'segundo', selectedAt: now - 2, sequence: 2 },
        ],
        [],
        now,
      ),
    ).toEqual([first, second])
  })

  it('conserva el orden y no modifica las entradas', () => {
    const candidates = [createKanji('primero'), createKanji('bloqueado'), createKanji('ultimo')]
    const selections: SessionSelection[] = [
      { kanjiId: 'bloqueado', selectedAt: now - 1, sequence: 2 },
      { kanjiId: 'irrelevante', selectedAt: now - 2, sequence: 1 },
    ]
    const answers: SessionAnswer[] = [
      { kanjiId: 'irrelevante', isCorrect: true, answeredAt: now - 1, sequence: 1 },
    ]
    const originalCandidates = [...candidates]
    const originalSelections = selections.map((selection) => ({ ...selection }))
    const originalAnswers = answers.map((answer) => ({ ...answer }))

    expect(filterUnnecessaryRepetitions(candidates, selections, answers, now)).toEqual([
      candidates[0],
      candidates[2],
    ])
    expect(candidates).toEqual(originalCandidates)
    expect(selections).toEqual(originalSelections)
    expect(answers).toEqual(originalAnswers)
  })

  it('lanza un error con índice, campo y motivo ante datos inválidos', () => {
    expect(() =>
      filterUnnecessaryRepetitions(
        [],
        [{ kanjiId: '', selectedAt: now, sequence: 1 }],
        [],
        now,
      ),
    ).toThrow(SessionRepetitionError)

    try {
      filterUnnecessaryRepetitions(
        [],
        [{ kanjiId: 'válido', selectedAt: now + 1, sequence: 1 }],
        [],
        now,
      )
    } catch (error) {
      expect(error).toBeInstanceOf(SessionRepetitionError)
      expect(error).toMatchObject({ index: 0, field: 'selectedAt', reason: 'no puede ser mayor que now' })
    }
  })

  it('acepta arreglos vacíos y devuelve un arreglo nuevo vacío', () => {
    const candidates: Kanji[] = []
    const result = filterUnnecessaryRepetitions(candidates, [], [], now)

    expect(result).toEqual([])
    expect(result).not.toBe(candidates)
  })

  it.each([
    [[null], '$'],
    [[{ kanjiId: 'válido', selectedAt: 0, sequence: 1 }], 'selectedAt'],
    [[{ kanjiId: 'válido', selectedAt: now, sequence: 0 }], 'sequence'],
    [[
      { kanjiId: 'uno', selectedAt: now - 1, sequence: 1 },
      { kanjiId: 'dos', selectedAt: now, sequence: 1 },
    ], 'sequence'],
  ])('rechaza cada forma restante de selección inválida', (selections, field) => {
    try {
      filterUnnecessaryRepetitions([], selections as SessionSelection[], [], now)
    } catch (error) {
      expect(error).toMatchObject({ field: field ?? 'sequence' })
      return
    }
    throw new Error('Se esperaba un SessionRepetitionError')
  })

  it.each([
    [[{ kanjiId: 'válido', isCorrect: 'sí', answeredAt: now, sequence: 1 }], 'isCorrect'],
    [[{ kanjiId: 'válido', isCorrect: true, answeredAt: 0, sequence: 1 }], 'answeredAt'],
    [[{ kanjiId: 'válido', isCorrect: true, answeredAt: now, sequence: 2 }], 'sequence'],
    [[
      { kanjiId: 'uno', isCorrect: true, answeredAt: now - 1, sequence: 1 },
      { kanjiId: 'dos', isCorrect: false, answeredAt: now, sequence: 1 },
    ], 'sequence'],
  ])('rechaza cada forma restante de respuesta inválida', (answers, field) => {
    try {
      filterUnnecessaryRepetitions([], [], answers as SessionAnswer[], now)
    } catch (error) {
      expect(error).toMatchObject({ field })
      return
    }
    throw new Error('Se esperaba un SessionRepetitionError')
  })
})
