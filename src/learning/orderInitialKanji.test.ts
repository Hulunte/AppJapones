import { describe, expect, it } from 'vitest'
import { Kanji } from '../domain/kanji/Kanji'
import { orderInitialKanji } from './orderInitialKanji'

function createKanji(
  id: string,
  priority: number,
  learningOrder: number,
): Kanji {
  return new Kanji({
    id,
    character: `字${id}`,
    targetReading: {
      kana: 'じ',
      romaji: 'ji',
      acceptedEquivalents: [],
    },
    meaningEs: { text: 'carácter' },
    priority,
    learningOrder,
  })
}

describe('orderInitialKanji', () => {
  it('acepta un arreglo vacío y devuelve una lista nueva', () => {
    const input: Kanji[] = []

    const result = orderInitialKanji(input)

    expect(result).toEqual([])
    expect(result).not.toBe(input)
  })

  it('conserva un único kanji en una lista nueva', () => {
    const kanji = createKanji('uno', 50, 1)
    const input = [kanji]

    const result = orderInitialKanji(input)

    expect(result).toEqual([kanji])
    expect(result).not.toBe(input)
  })

  it('ordena las prioridades distintas de forma descendente', () => {
    const result = orderInitialKanji([
      createKanji('media', 50, 1),
      createKanji('alta', 100, 3),
      createKanji('baja', 0, 2),
    ])

    expect(result.map(({ id }) => id)).toEqual(['alta', 'media', 'baja'])
  })

  it('resuelve empates de prioridad por learningOrder ascendente', () => {
    const result = orderInitialKanji([
      createKanji('tercero', 50, 3),
      createKanji('primero', 50, 1),
      createKanji('segundo', 50, 2),
    ])

    expect(result.map(({ id }) => id)).toEqual(['primero', 'segundo', 'tercero'])
  })

  it('resuelve empates completos por id ascendente', () => {
    const result = orderInitialKanji([
      createKanji('zeta', 50, 1),
      createKanji('alfa', 50, 1),
      createKanji('beta', 50, 1),
    ])

    expect(result.map(({ id }) => id)).toEqual(['alfa', 'beta', 'zeta'])
  })

  it('no modifica el arreglo ni los elementos de entrada', () => {
    const first = createKanji('primero', 50, 2)
    const second = createKanji('segundo', 100, 1)
    const input = [first, second]
    const original = [...input]

    orderInitialKanji(input)

    expect(input).toEqual(original)
    expect(input[0]).toBe(first)
    expect(input[1]).toBe(second)
  })

  it('produce el mismo resultado para la misma entrada', () => {
    const input = [
      createKanji('zeta', 50, 2),
      createKanji('alfa', 50, 1),
      createKanji('prioridad', 100, 3),
    ]

    expect(orderInitialKanji(input)).toEqual(orderInitialKanji(input))
  })
})
