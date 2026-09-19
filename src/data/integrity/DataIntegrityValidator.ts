import { validateKanjiRecords } from '../kanji/KanjiDataValidator'

export type IntegrityCollection = 'catalog' | 'progress' | 'answers'

export type IntegrityErrorCode =
  | 'INVALID_ROOT'
  | 'INVALID_RECORD'
  | 'MISSING_FIELD'
  | 'INVALID_TYPE'
  | 'EMPTY_VALUE'
  | 'DUPLICATE_ID'
  | 'DUPLICATE_CHARACTER'
  | 'INVALID_REFERENCE'
  | 'INVALID_STATE'
  | 'INVALID_COUNT'
  | 'INVALID_TIMESTAMP'
  | 'FUTURE_TIMESTAMP'
  | 'INVALID_DATE_ORDER'

export interface IntegrityValidationError {
  collection: IntegrityCollection
  index: number
  field: string
  code: IntegrityErrorCode
  message: string
}

export interface IntegrityValidationResult {
  valid: boolean
  errors: IntegrityValidationError[]
}

const states = new Set(['new', 'kana', 'no-kana', 'review'])

export function validateCatalogIntegrity(records: unknown): IntegrityValidationResult {
  const validation = validateKanjiRecords(records)
  const errors: IntegrityValidationError[] = validation.errors.map((validationError) => ({
    collection: 'catalog' as const,
    index: validationError.index,
    field: validationError.field,
    // KanjiDataValidator has more specific legacy codes which must be propagated unchanged.
    code: validationError.code as IntegrityErrorCode,
    message: validationError.message,
  }))

  if (!Array.isArray(records)) {
    return result(errors)
  }

  records.forEach((record, index) => {
    if (!isRecord(record)) {
      errors.push(createError('catalog', index, '$', 'INVALID_RECORD', 'el registro debe ser un objeto no nulo'))
      return
    }

    validateCatalogEquivalents(record, index, errors)
  })

  return result(errors)
}

export function validateProgressIntegrity(
  records: unknown,
  catalogIds: readonly string[],
  nowMs: number,
): IntegrityValidationResult {
  const catalogIdSet = new Set(catalogIds)
  return validateRecords(records, 'progress', (record, index, errors) => {
    validateReference(record, index, 'kanjiId', catalogIdSet, 'progress', errors)
    validateState(record, index, 'state', errors)
    for (const field of ['correctCount', 'incorrectCount', 'correctStreak', 'incorrectStreak'] as const) {
      validateCount(record, index, field, errors)
    }

    const lastReviewedAt = validateOptionalTimestamp(record, index, 'lastReviewedAt', nowMs, errors)
    const nextReviewAt = validateOptionalTimestamp(record, index, 'nextReviewAt', nowMs, errors)
    if (lastReviewedAt !== undefined && nextReviewAt !== undefined && nextReviewAt < lastReviewedAt) {
      errors.push(createError('progress', index, 'nextReviewAt', 'INVALID_DATE_ORDER', 'no puede ser anterior a lastReviewedAt'))
    }
  }, 'kanjiId')
}

export function validateAnswerHistoryIntegrity(
  records: unknown,
  catalogIds: readonly string[],
  nowMs: number,
): IntegrityValidationResult {
  const catalogIdSet = new Set(catalogIds)
  return validateRecords(records, 'answers', (record, index, errors) => {
    validateRequiredString(record, index, 'id', 'answers', errors)
    validateReference(record, index, 'kanjiId', catalogIdSet, 'answers', errors)
    validateRequiredType(record, index, 'submittedAnswer', 'string', 'answers', errors)
    validateRequiredType(record, index, 'isCorrect', 'boolean', 'answers', errors)
    validateRequiredTimestamp(record, index, 'answeredAt', nowMs, errors)
    validateState(record, index, 'learningState', errors, 'answers')
  }, 'id')
}

function validateRecords(
  input: unknown,
  collection: Exclude<IntegrityCollection, 'catalog'>,
  validate: (record: Record<string, unknown>, index: number, errors: IntegrityValidationError[]) => void,
  uniqueField: 'kanjiId' | 'id',
): IntegrityValidationResult {
  if (!Array.isArray(input)) {
    return result([createError(collection, -1, '$', 'INVALID_ROOT', 'la raíz debe ser un arreglo')])
  }

  const errors: IntegrityValidationError[] = []
  const seen = new Set<string>()
  input.forEach((item, index) => {
    if (!isRecord(item)) {
      errors.push(createError(collection, index, '$', 'INVALID_RECORD', 'el registro debe ser un objeto no nulo'))
      return
    }

    validate(item, index, errors)
    const identifier = item[uniqueField]
    if (typeof identifier === 'string' && identifier.trim().length > 0) {
      if (seen.has(identifier)) {
        errors.push(createError(collection, index, uniqueField, 'DUPLICATE_ID', 'el identificador está repetido'))
      } else {
        seen.add(identifier)
      }
    }
  })
  return result(errors)
}

function validateCatalogEquivalents(record: Record<string, unknown>, index: number, errors: IntegrityValidationError[]): void {
  const targetReading = record.targetReading
  if (!isRecord(targetReading) || !Array.isArray(targetReading.acceptedEquivalents)) return

  const equivalents = new Set<string>()
  targetReading.acceptedEquivalents.forEach((value, equivalentIndex) => {
    if (typeof value !== 'string' || value.trim().length === 0) return
    const normalized = value.trim().toLowerCase()
    if (equivalents.has(normalized)) {
      errors.push(createError('catalog', index, `targetReading.acceptedEquivalents.${equivalentIndex}`, 'INVALID_TYPE', 'la equivalencia está repetida'))
    } else {
      equivalents.add(normalized)
    }
  })
}

function validateReference(record: Record<string, unknown>, index: number, field: 'kanjiId', catalogIds: Set<string>, collection: IntegrityCollection, errors: IntegrityValidationError[]): void {
  const value = record[field]
  if (value === undefined) {
    errors.push(createError(collection, index, field, 'MISSING_FIELD', 'el campo es obligatorio'))
  } else if (typeof value !== 'string' || value.trim().length === 0 || !catalogIds.has(value)) {
    errors.push(createError(collection, index, field, 'INVALID_REFERENCE', 'debe referirse a un id del catálogo'))
  }
}

function validateState(record: Record<string, unknown>, index: number, field: 'state' | 'learningState', errors: IntegrityValidationError[], collection: IntegrityCollection = 'progress'): void {
  const value = record[field]
  if (value === undefined) errors.push(createError(collection, index, field, 'MISSING_FIELD', 'el campo es obligatorio'))
  else if (typeof value !== 'string' || !states.has(value)) errors.push(createError(collection, index, field, 'INVALID_STATE', 'el estado no es válido'))
}

function validateCount(record: Record<string, unknown>, index: number, field: 'correctCount' | 'incorrectCount' | 'correctStreak' | 'incorrectStreak', errors: IntegrityValidationError[]): void {
  const value = record[field]
  if (value === undefined) errors.push(createError('progress', index, field, 'MISSING_FIELD', 'el campo es obligatorio'))
  else if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) errors.push(createError('progress', index, field, 'INVALID_COUNT', 'debe ser un entero mayor o igual a cero'))
}

function validateOptionalTimestamp(record: Record<string, unknown>, index: number, field: 'lastReviewedAt' | 'nextReviewAt', nowMs: number, errors: IntegrityValidationError[]): number | undefined {
  const value = record[field]
  if (value === undefined) {
    errors.push(createError('progress', index, field, 'MISSING_FIELD', 'el campo es obligatorio'))
    return undefined
  }
  if (value === null) return undefined
  if (typeof value !== 'number' || !Number.isInteger(value) || !Number.isFinite(value)) {
    errors.push(createError('progress', index, field, 'INVALID_TIMESTAMP', 'debe ser un timestamp Unix en milisegundos o null'))
    return undefined
  }
  if (value > nowMs) errors.push(createError('progress', index, field, 'FUTURE_TIMESTAMP', 'no puede estar en el futuro'))
  return value
}

function validateRequiredTimestamp(record: Record<string, unknown>, index: number, field: 'answeredAt', nowMs: number, errors: IntegrityValidationError[]): void {
  const value = record[field]
  if (value === undefined) errors.push(createError('answers', index, field, 'MISSING_FIELD', 'el campo es obligatorio'))
  else if (typeof value !== 'number' || !Number.isInteger(value) || !Number.isFinite(value) || value <= 0) errors.push(createError('answers', index, field, 'INVALID_TIMESTAMP', 'debe ser un timestamp Unix en milisegundos mayor que cero'))
  else if (value > nowMs) errors.push(createError('answers', index, field, 'FUTURE_TIMESTAMP', 'no puede estar en el futuro'))
}

function validateRequiredString(record: Record<string, unknown>, index: number, field: 'id', collection: IntegrityCollection, errors: IntegrityValidationError[]): void {
  const value = record[field]
  if (value === undefined) errors.push(createError(collection, index, field, 'MISSING_FIELD', 'el campo es obligatorio'))
  else if (typeof value !== 'string') errors.push(createError(collection, index, field, 'INVALID_TYPE', 'debe ser una cadena'))
  else if (value.trim().length === 0) errors.push(createError(collection, index, field, 'EMPTY_VALUE', 'no puede estar vacío'))
}

function validateRequiredType(record: Record<string, unknown>, index: number, field: 'submittedAnswer' | 'isCorrect', expected: 'string' | 'boolean', collection: IntegrityCollection, errors: IntegrityValidationError[]): void {
  const value = record[field]
  if (value === undefined) errors.push(createError(collection, index, field, 'MISSING_FIELD', 'el campo es obligatorio'))
  else if (typeof value !== expected) errors.push(createError(collection, index, field, 'INVALID_TYPE', `debe ser ${expected === 'string' ? 'una cadena' : 'booleano'}`))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function createError(collection: IntegrityCollection, index: number, field: string, code: IntegrityErrorCode, cause: string): IntegrityValidationError {
  return { collection, index, field, code, message: `Colección ${collection}, índice ${index}, campo ${field}, código ${code}: ${cause}.` }
}

function result(errors: IntegrityValidationError[]): IntegrityValidationResult {
  return { valid: errors.length === 0, errors }
}
