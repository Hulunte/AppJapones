import { describe, expect, it } from 'vitest'
import {
  matchesRomajiAnswer,
  normalizeRomaji,
  TargetReading,
  type TargetReadingData,
} from './TargetReading'

const validReading: TargetReadingData = {
  romaji: 'Ichi',
  kana: 'いち',
  acceptedEquivalents: [' Iti '],
}

describe('TargetReading', () => {
  it('crea una lectura objetivo inmutable y normaliza el romaji', () => {
    const reading = new TargetReading(validReading)

    expect(reading).toMatchObject({
      romaji: 'ichi',
      kana: 'いち',
      acceptedEquivalents: ['iti'],
    })
    expect(Object.isFrozen(reading)).toBe(true)
    expect(Object.isFrozen(reading.acceptedEquivalents)).toBe(true)
  })

  it.each([
    [{ ...validReading, romaji: '' }],
    [{ ...validReading, romaji: '   ' }],
    [{ ...validReading, kana: '' }],
    [{ ...validReading, kana: '   ' }],
    [{ ...validReading, acceptedEquivalents: [''] }],
    [{ ...validReading, acceptedEquivalents: ['   '] }],
    [{ ...validReading, acceptedEquivalents: 'iti' as unknown as string[] }],
    [{ ...validReading, acceptedEquivalents: [' ICHI '] }],
  ])('rechaza datos inválidos: %o', (data) => {
    expect(() => new TargetReading(data)).toThrow()
  })

  it('serializa y deserializa sin perder la lectura normalizada', () => {
    const serialized = JSON.stringify(new TargetReading(validReading))
    const restored = TargetReading.fromJSON(JSON.parse(serialized))

    expect(restored).toEqual(new TargetReading(validReading))
    expect(restored.toJSON()).toEqual({
      romaji: 'ichi',
      kana: 'いち',
      acceptedEquivalents: ['iti'],
    })
  })

  it.each([null, [], { ...validReading, romaji: 1 }, { romaji: validReading.romaji }])(
    'rechaza datos serializados inválidos: %o',
    (data) => {
      expect(() => TargetReading.fromJSON(data)).toThrow()
    },
  )

  it('conserva únicamente las equivalencias configuradas explícitamente', () => {
    const reading = new TargetReading({
      romaji: 'shi',
      kana: 'し',
      acceptedEquivalents: ['si'],
    })

    expect(reading.acceptedEquivalents).toEqual(['si'])
    expect(reading.acceptedEquivalents).not.toContain('ci')
  })

  describe('matchesRomajiAnswer', () => {
    const reading = new TargetReading({
      romaji: 'shi',
      kana: 'し',
      acceptedEquivalents: ['si'],
    })

    it('acepta la respuesta canónica y una equivalencia configurada', () => {
      expect(matchesRomajiAnswer('shi', reading)).toBe(true)
      expect(matchesRomajiAnswer('si', reading)).toBe(true)
    })

    it('ignora diferencias de mayúsculas y espacios laterales', () => {
      expect(matchesRomajiAnswer('  SHI  ', reading)).toBe(true)
      expect(matchesRomajiAnswer(' SI ', reading)).toBe(true)
    })

    it.each(['ci', 'sii', 'shi!', 's hi', '']) (
      'rechaza respuestas incorrectas sin corregirlas: %s',
      (answer) => {
        expect(matchesRomajiAnswer(answer, reading)).toBe(false)
      },
    )
  })

  describe('normalizeRomaji', () => {
    it.each([
      ['SHI', 'shi'],
      ['  Shi  ', 'shi'],
      [' SI ', 'si'],
    ])('normaliza mayúsculas y espacios laterales: %s', (answer, expected) => {
      expect(normalizeRomaji(answer)).toBe(expected)
    })

    it.each([
      ['s hi', 's hi'],
      ['shī', 'shī'],
      ['shi!', 'shi!'],
    ])('no transforma contenido no configurado: %s', (answer, expected) => {
      expect(normalizeRomaji(answer)).toBe(expected)
    })
  })
})
