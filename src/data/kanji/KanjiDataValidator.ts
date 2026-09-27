/** Forma serializada de un kanji que puede incorporarse al catálogo. */
export interface KanjiRecord {
  id: string
  character: string
  targetReading: {
    kana: string
    romaji: string
    acceptedEquivalents: string[]
  }
  meaningEs: {
    text: string
    alternatives?: string[]
  }
  learningOrder: number
  priority: number
}

export type ValidationErrorCode =
  | 'INVALID_ROOT'
  | 'MISSING_FIELD'
  | 'INVALID_TYPE'
  | 'EMPTY_VALUE'
  | 'DUPLICATE_ID'
  | 'DUPLICATE_CHARACTER'
  | 'INVALID_PRIORITY'
  | 'INVALID_LEARNING_ORDER'
  | 'INVALID_TARGET_READING'
  | 'INVALID_MEANING'

export interface ValidationError {
  index: number
  field: string
  code: ValidationErrorCode
  message: string
}

export interface ValidationResult {
  valid: boolean
  errors: ValidationError[]
}

/**
 * Comprueba una colección completa de datos sin lanzar por entradas inválidas.
 */
export function validateKanjiRecords(input: unknown): ValidationResult {
  if (!Array.isArray(input)) {
    return {
      valid: false,
      errors: [error(-1, '$', 'INVALID_ROOT', 'la raíz debe ser un arreglo')],
    }
  }

  const errors: ValidationError[] = []
  const ids = new Set<string>()
  const characters = new Set<string>()

  input.forEach((item, index) => {
    if (!isRecord(item)) {
      errors.push(error(index, '$', 'INVALID_TYPE', 'el registro debe ser un objeto'))
      return
    }

    validateRequiredString(item, index, 'id', errors)
    validateRequiredString(item, index, 'character', errors)
    validateTargetReading(item, index, errors)
    validateMeaningEs(item, index, errors)
    validateLearningOrder(item, index, errors)
    validatePriority(item, index, errors)

    if (typeof item.id === 'string') {
      if (ids.has(item.id)) {
        errors.push(error(index, 'id', 'DUPLICATE_ID', 'el id está repetido'))
      } else {
        ids.add(item.id)
      }
    }

    if (typeof item.character === 'string') {
      if (characters.has(item.character)) {
        errors.push(error(index, 'character', 'DUPLICATE_CHARACTER', 'el carácter está repetido'))
      } else {
        characters.add(item.character)
      }
    }
  })

  return { valid: errors.length === 0, errors }
}

function validateRequiredString(
  record: Record<string, unknown>,
  index: number,
  field: 'id' | 'character',
  errors: ValidationError[],
): void {
  const value = record[field]
  if (value === undefined) {
    errors.push(error(index, field, 'MISSING_FIELD', 'el campo es obligatorio'))
  } else if (typeof value !== 'string') {
    errors.push(error(index, field, 'INVALID_TYPE', 'debe ser una cadena'))
  } else if (value.trim().length === 0) {
    errors.push(error(index, field, 'EMPTY_VALUE', 'no puede estar vacío'))
  }
}

function validateTargetReading(
  record: Record<string, unknown>,
  index: number,
  errors: ValidationError[],
): void {
  const value = record.targetReading
  if (value === undefined) {
    errors.push(error(index, 'targetReading', 'MISSING_FIELD', 'el campo es obligatorio'))
    return
  }
  if (!isRecord(value)) {
    errors.push(error(index, 'targetReading', 'INVALID_TARGET_READING', 'debe ser un objeto válido'))
    return
  }

  validateReadingString(value, index, 'kana', errors)
  validateReadingString(value, index, 'romaji', errors)

  const equivalents = value.acceptedEquivalents
  if (equivalents === undefined) {
    errors.push(error(index, 'targetReading.acceptedEquivalents', 'MISSING_FIELD', 'el campo es obligatorio'))
  } else if (!Array.isArray(equivalents)) {
    errors.push(error(index, 'targetReading.acceptedEquivalents', 'INVALID_TARGET_READING', 'debe ser un arreglo'))
  } else {
    equivalents.forEach((equivalent, equivalentIndex) => {
      const field = `targetReading.acceptedEquivalents.${equivalentIndex}`
      if (typeof equivalent !== 'string' || equivalent.trim().length === 0) {
        errors.push(error(index, field, 'INVALID_TARGET_READING', 'debe ser una cadena no vacía'))
      }
    })

    if (typeof value.romaji === 'string') {
      const canonical = value.romaji.trim().toLowerCase()
      if (equivalents.some((equivalent) => typeof equivalent === 'string' && equivalent.trim().toLowerCase() === canonical)) {
        errors.push(error(index, 'targetReading.acceptedEquivalents', 'INVALID_TARGET_READING', 'no puede incluir la lectura canónica'))
      }
    }
  }
}

function validateReadingString(
  reading: Record<string, unknown>,
  index: number,
  field: 'kana' | 'romaji',
  errors: ValidationError[],
): void {
  const value = reading[field]
  const path = `targetReading.${field}`
  if (value === undefined) {
    errors.push(error(index, path, 'MISSING_FIELD', 'el campo es obligatorio'))
  } else if (typeof value !== 'string' || value.trim().length === 0) {
    errors.push(error(index, path, 'INVALID_TARGET_READING', 'debe ser una cadena no vacía'))
  }
}

function validateMeaningEs(record: Record<string, unknown>, index: number, errors: ValidationError[]): void {
  const value = record.meaningEs
  if (value === undefined) {
    errors.push(error(index, 'meaningEs', 'MISSING_FIELD', 'el campo es obligatorio'))
    return
  }
  if (!isRecord(value)) {
    errors.push(error(index, 'meaningEs', 'INVALID_MEANING', 'debe ser un objeto válido'))
    return
  }

  const text = value.text
  if (text === undefined) {
    errors.push(error(index, 'meaningEs.text', 'MISSING_FIELD', 'el campo es obligatorio'))
  } else if (typeof text !== 'string' || text.trim().length === 0) {
    errors.push(error(index, 'meaningEs.text', 'INVALID_MEANING', 'debe ser una cadena no vacía'))
  } else if (text.trim().length > 200 || /\r|\n/.test(text) || hasReservedMeaningMarker(text)) {
    errors.push(error(index, 'meaningEs.text', 'INVALID_MEANING', 'no cumple las reglas del significado'))
  }

  const alternatives = value.alternatives
  if (alternatives !== undefined) {
    if (!Array.isArray(alternatives)) {
      errors.push(error(index, 'meaningEs.alternatives', 'INVALID_MEANING', 'debe ser un arreglo'))
      return
    }

    const normalized = new Set(typeof text === 'string' ? [text.trim().toLocaleLowerCase('es')] : [])
    alternatives.forEach((alternative, alternativeIndex) => {
      const field = `meaningEs.alternatives.${alternativeIndex}`
      if (
        typeof alternative !== 'string' || alternative.trim().length === 0 ||
        alternative.trim().length > 200 || /\r|\n/.test(alternative) ||
        hasReservedMeaningMarker(alternative)
      ) {
        errors.push(error(index, field, 'INVALID_MEANING', 'debe ser un significado válido'))
        return
      }
      const comparable = alternative.trim().toLocaleLowerCase('es')
      if (normalized.has(comparable)) {
        errors.push(error(index, field, 'INVALID_MEANING', 'no puede estar duplicado'))
      }
      normalized.add(comparable)
    })
  }
}

function hasReservedMeaningMarker(value: string): boolean {
  return /(?:^|\s)(?:TBD|UNKNOWN|N\/A|PLACEHOLDER|TEST|FIXME)(?=\s|$)/i.test(value)
    || /(?:^|\s)TODO(?=\s|$)/.test(value)
}

function validateLearningOrder(record: Record<string, unknown>, index: number, errors: ValidationError[]): void {
  const value = record.learningOrder
  if (value === undefined) {
    errors.push(error(index, 'learningOrder', 'MISSING_FIELD', 'el campo es obligatorio'))
  } else if (typeof value !== 'number') {
    errors.push(error(index, 'learningOrder', 'INVALID_TYPE', 'debe ser un número'))
  } else if (!Number.isInteger(value) || value <= 0) {
    errors.push(error(index, 'learningOrder', 'INVALID_LEARNING_ORDER', 'debe ser un entero positivo'))
  }
}

function validatePriority(record: Record<string, unknown>, index: number, errors: ValidationError[]): void {
  const value = record.priority
  if (value === undefined) {
    errors.push(error(index, 'priority', 'MISSING_FIELD', 'el campo es obligatorio'))
  } else if (typeof value !== 'number') {
    errors.push(error(index, 'priority', 'INVALID_TYPE', 'debe ser un número'))
  } else if (!Number.isInteger(value) || value < 0 || value > 100) {
    errors.push(error(index, 'priority', 'INVALID_PRIORITY', 'debe ser un entero entre 0 y 100'))
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function error(index: number, field: string, code: ValidationErrorCode, cause: string): ValidationError {
  return { index, field, code, message: `Índice ${index}, campo ${field}, código ${code}: ${cause}.` }
}
