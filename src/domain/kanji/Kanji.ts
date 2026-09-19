import { TargetReading, type TargetReadingData } from './TargetReading'
import { MeaningEs, type MeaningEsData } from './MeaningEs'

/**
 * Datos persistibles de una unidad individual de aprendizaje de kanji.
 */
export interface KanjiData {
  readonly id: string
  readonly character: string
  readonly targetReading: TargetReadingData
  readonly meaningEs: MeaningEsData
  readonly learningOrder: number
  readonly priority: number
}

/**
 * Entidad de dominio para un kanji del catálogo.
 */
export class Kanji implements KanjiData {
  public readonly id: string
  public readonly character: string
  public readonly targetReading: TargetReading
  public readonly meaningEs: MeaningEs
  public readonly learningOrder: number
  public readonly priority: number

  public constructor(data: KanjiData) {
    validateKanjiData(data)

    this.id = data.id
    this.character = data.character
    this.targetReading = new TargetReading(data.targetReading)
    this.meaningEs = new MeaningEs(data.meaningEs)
    this.learningOrder = data.learningOrder
    this.priority = data.priority

    Object.freeze(this)
  }

  public static fromJSON(data: unknown): Kanji {
    return new Kanji(asKanjiData(data))
  }

  public toJSON(): KanjiData {
    return {
      id: this.id,
      character: this.character,
      targetReading: this.targetReading.toJSON(),
      meaningEs: this.meaningEs.toJSON(),
      learningOrder: this.learningOrder,
      priority: this.priority,
    }
  }
}

/**
 * Compara dos kanji usando el orden inicial de aprendizaje determinista.
 */
export function compareKanjiForLearning(left: KanjiData, right: KanjiData): number {
  if (left.priority !== right.priority) {
    return right.priority - left.priority
  }

  if (left.learningOrder !== right.learningOrder) {
    return left.learningOrder - right.learningOrder
  }

  if (left.id < right.id) {
    return -1
  }

  if (left.id > right.id) {
    return 1
  }

  return 0
}

function asKanjiData(data: unknown): KanjiData {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new TypeError('Los datos de kanji deben ser un objeto.')
  }

  const record = data as Record<string, unknown>

  return {
    id: record.id as string,
    character: record.character as string,
    targetReading: record.targetReading as TargetReadingData,
    meaningEs: record.meaningEs as MeaningEsData,
    learningOrder: record.learningOrder as number,
    priority: record.priority as number,
  }
}

function validateKanjiData(data: KanjiData): void {
  if (typeof data !== 'object' || data === null) {
    throw new TypeError('Los datos de kanji deben ser un objeto.')
  }

  validateNonEmptyString(data.id, 'id')
  validateNonEmptyString(data.character, 'character')
  new TargetReading(data.targetReading)
  new MeaningEs(data.meaningEs)

  if (!Number.isInteger(data.learningOrder) || data.learningOrder <= 0) {
    throw new RangeError('learningOrder debe ser un entero positivo.')
  }

  if (!Number.isInteger(data.priority) || data.priority < 0 || data.priority > 100) {
    throw new RangeError('priority debe ser un entero entre 0 y 100.')
  }
}

function validateNonEmptyString(value: unknown, field: string): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${field} debe ser un string no vacío.`)
  }
}
