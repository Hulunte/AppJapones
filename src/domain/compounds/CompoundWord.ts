import { MeaningEs, type MeaningEsData } from '../kanji/MeaningEs'
import { TargetReading, type TargetReadingData } from '../kanji/TargetReading'

export interface CompoundWordData {
  readonly id: string
  readonly writtenForm: string
  readonly targetReading: TargetReadingData
  readonly meaningEs: MeaningEsData
  readonly learningOrder: number
  readonly sourceEntryId: string
}

/** Una palabra real formada por dos o más kanji y su lectura contextual. */
export class CompoundWord implements CompoundWordData {
  public readonly id: string
  public readonly writtenForm: string
  public readonly targetReading: TargetReading
  public readonly meaningEs: MeaningEs
  public readonly learningOrder: number
  public readonly sourceEntryId: string
  public readonly componentKanji: readonly string[]

  public constructor(data: CompoundWordData) {
    validate(data)
    this.id = data.id
    this.writtenForm = data.writtenForm
    this.targetReading = new TargetReading(data.targetReading)
    this.meaningEs = new MeaningEs(data.meaningEs)
    this.learningOrder = data.learningOrder
    this.sourceEntryId = data.sourceEntryId
    this.componentKanji = Object.freeze([...data.writtenForm])
    Object.freeze(this)
  }
}

export function importCompoundWords(records: readonly CompoundWordData[]): readonly CompoundWord[] {
  const words = records.map((record) => new CompoundWord(record))
  if (new Set(words.map((word) => word.id)).size !== words.length) {
    throw new RangeError('Los identificadores de palabras compuestas deben ser únicos.')
  }
  if (new Set(words.map((word) => word.writtenForm)).size !== words.length) {
    throw new RangeError('Las palabras compuestas no pueden estar duplicadas.')
  }
  words.sort((left, right) => left.learningOrder - right.learningOrder)
  return Object.freeze(words)
}

function validate(data: CompoundWordData): void {
  nonEmpty(data.id, 'id')
  nonEmpty(data.writtenForm, 'writtenForm')
  if (!/^\p{Script=Han}{2,}$/u.test(data.writtenForm)) {
    throw new TypeError('writtenForm debe contener al menos dos kanji.')
  }
  new TargetReading(data.targetReading)
  new MeaningEs(data.meaningEs)
  if (!Number.isInteger(data.learningOrder) || data.learningOrder <= 0) {
    throw new RangeError('learningOrder debe ser un entero positivo.')
  }
  if (!/^\d+$/.test(data.sourceEntryId)) {
    throw new TypeError('sourceEntryId debe ser un identificador numérico de JMdict.')
  }
}

function nonEmpty(value: unknown, field: string): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${field} debe ser un string no vacío.`)
  }
}
