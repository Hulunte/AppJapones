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

  it.each([null, [], { text: 1 }, {}])('rechaza datos serializados inválidos: %o', (data) => {
    expect(() => MeaningEs.fromJSON(data)).toThrow()
  })
})
