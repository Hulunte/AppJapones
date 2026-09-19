import { describe, expect, it } from 'vitest'
import { compareKanjiForLearning, Kanji, type KanjiData } from './Kanji'

const validKanji: KanjiData = {
  id: 'kanji-ichi',
  character: '一',
  targetReading: {
    romaji: 'ichi',
    kana: 'いち',
    acceptedEquivalents: [],
  },
  meaningEs: { text: 'uno' },
  learningOrder: 1,
  priority: 50,
}

describe('Kanji', () => {
  it('crea una entidad con los campos obligatorios', () => {
    const kanji = new Kanji(validKanji)

    expect(kanji).toMatchObject(validKanji)
  })

  it.each([
    [{ ...validKanji, id: '' }],
    [{ ...validKanji, id: '   ' }],
    [{ ...validKanji, character: '' }],
    [{ ...validKanji, character: '   ' }],
    [{ ...validKanji, targetReading: { ...validKanji.targetReading, romaji: '' } }],
    [{ ...validKanji, meaningEs: { text: '' } }],
    [{ ...validKanji, learningOrder: 0 }],
    [{ ...validKanji, learningOrder: 1.5 }],
    [{ ...validKanji, priority: -1 }],
    [{ ...validKanji, priority: 101 }],
    [{ ...validKanji, priority: 50.5 }],
  ])('rechaza datos inválidos: %o', (data) => {
    expect(() => new Kanji(data)).toThrow()
  })

  it('serializa y deserializa sin perder información', () => {
    const serialized = JSON.stringify(new Kanji(validKanji))
    const restored = Kanji.fromJSON(JSON.parse(serialized))

    expect(restored).toEqual(new Kanji(validKanji))
    expect(restored.toJSON()).toEqual(validKanji)
  })

  it('es inmutable', () => {
    const kanji = new Kanji(validKanji)

    expect(Object.isFrozen(kanji)).toBe(true)
    expect(() => {
      ;(kanji as { id: string }).id = 'kanji-modificado'
    }).toThrow(TypeError)
    expect(kanji.id).toBe(validKanji.id)
  })

  it.each([null, [], { ...validKanji, id: 1 }, { id: validKanji.id }])(
    'rechaza datos serializados inválidos: %o',
    (data) => {
      expect(() => Kanji.fromJSON(data)).toThrow()
    },
  )
})

describe('compareKanjiForLearning', () => {
  it('ordena por prioridad descendente, orden ascendente e id ascendente', () => {
    const sameOrder = new Kanji({ ...validKanji, id: 'kanji-b', learningOrder: 2, priority: 60 })
    const firstById = new Kanji({ ...validKanji, id: 'kanji-a', learningOrder: 2, priority: 60 })
    const lowerPriority = new Kanji({ ...validKanji, id: 'kanji-c', learningOrder: 1, priority: 50 })

    const ordered = [lowerPriority, sameOrder, firstById].sort(compareKanjiForLearning)

    expect(ordered.map(({ id }) => id)).toEqual(['kanji-a', 'kanji-b', 'kanji-c'])
  })
})
