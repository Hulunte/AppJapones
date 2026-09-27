import { describe, expect, it } from 'vitest'
import { MeaningEs, type MeaningEsData } from './MeaningEs'

const validMeaning: MeaningEsData = { text: ' uno ' }

describe('MeaningEs', () => {
  it('crea un significado inmutable y elimina los espacios laterales', () => {
    const meaning = new MeaningEs(validMeaning)

    expect(meaning).toMatchObject({ text: 'uno' })
    expect(Object.isFrozen(meaning)).toBe(true)
  })

  it.each([
    [{ text: '' }],
    [{ text: '   ' }],
    [{ text: 'a'.repeat(201) }],
    [{ text: 'una\ntraducción' }],
    [{ text: 'pendiente TODO' }],
    [{ text: 'tbd' }],
    [{ text: 'UNKNOWN' }],
    [{ text: 'n/a' }],
    [{ text: 'placeholder' }],
    [{ text: 'test' }],
    [{ text: 'fixme' }],
  ])('rechaza textos inválidos: %o', (data) => {
    expect(() => new MeaningEs(data)).toThrow()
  })

  it('serializa y deserializa sin perder el texto normalizado', () => {
    const serialized = JSON.stringify(new MeaningEs(validMeaning))
    const restored = MeaningEs.fromJSON(JSON.parse(serialized))

    expect(restored).toEqual(new MeaningEs(validMeaning))
    expect(restored.toJSON()).toEqual({ text: 'uno' })
  })

  it('conserva y presenta varios significados en español', () => {
    const meaning = new MeaningEs({ text: ' día ', alternatives: [' sol ', 'jornada'] })

    expect(meaning.all).toEqual(['día', 'sol', 'jornada'])
    expect(meaning.displayText).toBe('día, sol, jornada')
    expect(meaning.toJSON()).toEqual({ text: 'día', alternatives: ['sol', 'jornada'] })
    expect(MeaningEs.fromJSON(meaning.toJSON())).toEqual(meaning)
  })

  it.each([
    { text: 'día', alternatives: 'sol' },
    { text: 'día', alternatives: [''] },
    { text: 'día', alternatives: ['DÍA'] },
    { text: 'día', alternatives: ['sol', ' SOL '] },
  ])('rechaza listas de significados alternativos inválidas: %o', (data) => {
    expect(() => new MeaningEs(data as MeaningEsData)).toThrow()
  })

  it.each([null, [], { text: 1 }, {}])('rechaza datos serializados inválidos: %o', (data) => {
    expect(() => MeaningEs.fromJSON(data)).toThrow()
  })
})
