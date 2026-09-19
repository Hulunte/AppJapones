import { describe, expect, it } from 'vitest'
import {
  validateAnswerHistoryIntegrity,
  validateCatalogIntegrity,
  validateProgressIntegrity,
} from './DataIntegrityValidator'

const nowMs = 1_700_000_000_000
const catalogIds = ['ichi', 'ni', 'san', 'yon']
const catalogRecord = {
  id: 'ichi', character: '一',
  targetReading: { kana: 'いち', romaji: 'ichi', acceptedEquivalents: ['iti'] },
  meaningEs: { text: 'uno' }, learningOrder: 1, priority: 50,
}

const progress = (state: 'new' | 'kana' | 'no-kana' | 'review', kanjiId = 'ichi') => ({
  kanjiId, state, correctCount: 1, incorrectCount: 0, correctStreak: 1, incorrectStreak: 0,
  lastReviewedAt: nowMs - 2_000, nextReviewAt: nowMs - 1_000,
})

const answer = (id: string, isCorrect: boolean) => ({
  id, kanjiId: 'ichi', submittedAnswer: isCorrect ? 'ichi' : '', isCorrect,
  answeredAt: nowMs - 1_000, learningState: 'kana',
})

function expectError(result: { errors: Array<{ collection: string, index: number, field: string, code: string }> }, expected: object): void {
  expect(result.errors).toEqual(expect.arrayContaining([expect.objectContaining(expected)]))
}

describe('DataIntegrityValidator', () => {
  it('acepta un catálogo válido y una colección vacía', () => {
    expect(validateCatalogIntegrity([catalogRecord])).toEqual({ valid: true, errors: [] })
    expect(validateCatalogIntegrity([])).toEqual({ valid: true, errors: [] })
  })

  it('reutiliza la validación del catálogo y detecta duplicados, lecturas y significados inválidos', () => {
    const result = validateCatalogIntegrity([
      catalogRecord,
      { ...catalogRecord },
      { ...catalogRecord, id: 'san', character: '三', targetReading: { kana: '', romaji: ' ', acceptedEquivalents: ['alt', ' ALT '] }, meaningEs: { text: 'TODO' } },
    ])

    expectError(result, { collection: 'catalog', index: 1, field: 'id', code: 'DUPLICATE_ID' })
    expectError(result, { collection: 'catalog', index: 1, field: 'character', code: 'DUPLICATE_CHARACTER' })
    expectError(result, { collection: 'catalog', index: 2, field: 'targetReading.kana', code: 'INVALID_TARGET_READING' })
    expectError(result, { collection: 'catalog', index: 2, field: 'meaningEs.text', code: 'INVALID_MEANING' })
    expectError(result, { collection: 'catalog', index: 2, field: 'targetReading.acceptedEquivalents.1', code: 'INVALID_TYPE' })
  })

  it('informa raíz inválida y registros que no son objetos sin perder sus índices', () => {
    const root = validateCatalogIntegrity({})
    expectError(root, { collection: 'catalog', index: -1, field: '$', code: 'INVALID_ROOT' })
    const result = validateProgressIntegrity([null, 3, []], catalogIds, nowMs)
    expect(result.errors.map(({ index, code }) => ({ index, code }))).toEqual([
      { index: 0, code: 'INVALID_RECORD' }, { index: 1, code: 'INVALID_RECORD' }, { index: 2, code: 'INVALID_RECORD' },
    ])
  })

  it('acepta progreso válido en cada estado y colecciones vacías', () => {
    expect(validateProgressIntegrity([
      progress('new', 'ichi'), progress('kana', 'ni'), progress('no-kana', 'san'), progress('review', 'yon'),
    ], catalogIds, nowMs).valid).toBe(true)
    expect(validateProgressIntegrity([], catalogIds, nowMs)).toEqual({ valid: true, errors: [] })
    expect(validateProgressIntegrity([
      progress('new', 'ichi'), progress('kana', 'ni'), progress('no-kana', 'san'),
    ], catalogIds, nowMs).valid).toBe(true)
  })

  it('detecta campos, estado, contadores, referencias, duplicados y fechas inválidas del progreso', () => {
    const result = validateProgressIntegrity([
      { ...progress('new'), state: 'invalid', correctCount: -1, incorrectCount: '0', lastReviewedAt: nowMs + 1, nextReviewAt: nowMs - 3_000 },
      { ...progress('kana', 'missing') },
      { ...progress('review', 'ichi') },
      { state: 'new', correctCount: 0, incorrectCount: 0, correctStreak: 0, incorrectStreak: 0, lastReviewedAt: null, nextReviewAt: null },
    ], catalogIds, nowMs)
    expectError(result, { collection: 'progress', index: 0, field: 'state', code: 'INVALID_STATE' })
    expectError(result, { collection: 'progress', index: 0, field: 'correctCount', code: 'INVALID_COUNT' })
    expectError(result, { collection: 'progress', index: 0, field: 'incorrectCount', code: 'INVALID_COUNT' })
    expectError(result, { collection: 'progress', index: 0, field: 'lastReviewedAt', code: 'FUTURE_TIMESTAMP' })
    expectError(result, { collection: 'progress', index: 0, field: 'nextReviewAt', code: 'INVALID_DATE_ORDER' })
    expectError(result, { collection: 'progress', index: 1, field: 'kanjiId', code: 'INVALID_REFERENCE' })
    expectError(result, { collection: 'progress', index: 2, field: 'kanjiId', code: 'DUPLICATE_ID' })
    expectError(result, { collection: 'progress', index: 3, field: 'kanjiId', code: 'MISSING_FIELD' })
  })

  it('acepta respuestas correctas e incorrectas y detecta sus errores', () => {
    expect(validateAnswerHistoryIntegrity([answer('one', true), { ...answer('two', false), kanjiId: 'ni' }], catalogIds, nowMs)).toEqual({ valid: true, errors: [] })
    const result = validateAnswerHistoryIntegrity([
      { ...answer('one', true), submittedAnswer: 1, isCorrect: 'yes', learningState: 'bad' },
      { ...answer('missing-ref', false), kanjiId: 'missing', answeredAt: 0 },
      { ...answer('one', false), answeredAt: nowMs + 1 },
      { kanjiId: 'ichi', submittedAnswer: '', isCorrect: true, answeredAt: nowMs, learningState: 'new' },
    ], catalogIds, nowMs)
    expectError(result, { collection: 'answers', index: 0, field: 'submittedAnswer', code: 'INVALID_TYPE' })
    expectError(result, { collection: 'answers', index: 0, field: 'isCorrect', code: 'INVALID_TYPE' })
    expectError(result, { collection: 'answers', index: 0, field: 'learningState', code: 'INVALID_STATE' })
    expectError(result, { collection: 'answers', index: 1, field: 'kanjiId', code: 'INVALID_REFERENCE' })
    expectError(result, { collection: 'answers', index: 1, field: 'answeredAt', code: 'INVALID_TIMESTAMP' })
    expectError(result, { collection: 'answers', index: 2, field: 'id', code: 'DUPLICATE_ID' })
    expectError(result, { collection: 'answers', index: 2, field: 'answeredAt', code: 'FUTURE_TIMESTAMP' })
    expectError(result, { collection: 'answers', index: 3, field: 'id', code: 'MISSING_FIELD' })
  })

  it('incluye todos los campos requeridos en cada error', () => {
    const result = validateAnswerHistoryIntegrity({}, catalogIds, nowMs)
    expect(result.errors.every((error) => (
      typeof error.collection === 'string' && typeof error.index === 'number' && typeof error.field === 'string' &&
      typeof error.code === 'string' && typeof error.message === 'string' && error.message.length > 0
    ))).toBe(true)
  })
})
