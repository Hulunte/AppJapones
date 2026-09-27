import { describe, expect, it } from 'vitest'
import { validateKanjiRecords, type KanjiRecord } from './KanjiDataValidator'

const validRecord: KanjiRecord = {
  id: 'kanji-ichi', character: '一',
  targetReading: { kana: 'いち', romaji: 'ichi', acceptedEquivalents: ['iti'] },
  meaningEs: { text: 'uno' }, learningOrder: 1, priority: 50,
}

describe('validateKanjiRecords', () => {
  it('acepta registros válidos', () => {
    expect(validateKanjiRecords([
      { ...validRecord, meaningEs: { text: 'uno', alternatives: ['unidad'] } },
    ])).toEqual({ valid: true, errors: [] })
  })

  it('rechaza significados alternativos inválidos o duplicados', () => {
    const errors = validateKanjiRecords([
      { ...validRecord, meaningEs: { text: 'uno', alternatives: ['UNO', ''] } },
    ]).errors

    expect(errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'meaningEs.alternatives.0', code: 'INVALID_MEANING' }),
      expect.objectContaining({ field: 'meaningEs.alternatives.1', code: 'INVALID_MEANING' }),
    ]))
  })

  it('informa una raíz que no es un arreglo', () => {
    expect(validateKanjiRecords({})).toMatchObject({
      valid: false,
      errors: [{ index: -1, field: '$', code: 'INVALID_ROOT' }],
    })
  })

  it('identifica ausencias, tipos, vacíos y rangos con sus rutas', () => {
    const invalid = {
      id: ' ', character: 1, targetReading: { kana: '', romaji: 1, acceptedEquivalents: 'ichi' },
      meaningEs: { text: '' }, learningOrder: 0, priority: 101,
    }
    const errors = validateKanjiRecords([invalid]).errors

    expect(errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ index: 0, field: 'id', code: 'EMPTY_VALUE' }),
      expect.objectContaining({ index: 0, field: 'character', code: 'INVALID_TYPE' }),
      expect.objectContaining({ index: 0, field: 'targetReading.kana', code: 'INVALID_TARGET_READING' }),
      expect.objectContaining({ index: 0, field: 'targetReading.romaji', code: 'INVALID_TARGET_READING' }),
      expect.objectContaining({ index: 0, field: 'targetReading.acceptedEquivalents', code: 'INVALID_TARGET_READING' }),
      expect.objectContaining({ index: 0, field: 'meaningEs.text', code: 'INVALID_MEANING' }),
      expect.objectContaining({ index: 0, field: 'learningOrder', code: 'INVALID_LEARNING_ORDER' }),
      expect.objectContaining({ index: 0, field: 'priority', code: 'INVALID_PRIORITY' }),
    ]))
  })

  it('distingue los campos ausentes', () => {
    const errors = validateKanjiRecords([{}]).errors
    expect(errors.map(({ field, code }) => ({ field, code }))).toEqual(expect.arrayContaining([
      { field: 'id', code: 'MISSING_FIELD' }, { field: 'character', code: 'MISSING_FIELD' },
      { field: 'targetReading', code: 'MISSING_FIELD' }, { field: 'meaningEs', code: 'MISSING_FIELD' },
      { field: 'learningOrder', code: 'MISSING_FIELD' }, { field: 'priority', code: 'MISSING_FIELD' },
    ]))
  })

  it('acumula errores de todos los registros e informa duplicados', () => {
    const result = validateKanjiRecords([
      validRecord,
      { ...validRecord, learningOrder: -1 },
      { ...validRecord, id: 'kanji-ni', character: '二', priority: 200 },
    ])

    expect(result.valid).toBe(false)
    expect(result.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ index: 1, field: 'learningOrder', code: 'INVALID_LEARNING_ORDER' }),
      expect.objectContaining({ index: 1, field: 'id', code: 'DUPLICATE_ID' }),
      expect.objectContaining({ index: 1, field: 'character', code: 'DUPLICATE_CHARACTER' }),
      expect.objectContaining({ index: 2, field: 'priority', code: 'INVALID_PRIORITY' }),
    ]))
    expect(result.errors.every(({ message, index, field, code }) => message.includes(String(index)) && message.includes(field) && message.includes(code))).toBe(true)
  })
})
