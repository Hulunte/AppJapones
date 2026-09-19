import { Kanji } from '../../domain/kanji/Kanji'
import {
  validateKanjiRecords,
  type KanjiRecord,
  type ValidationError,
} from './KanjiDataValidator'

export class KanjiDataImportError extends Error {
  public readonly errors: ValidationError[]

  public constructor(errors: ValidationError[]) {
    super('No se pudieron importar los registros de kanji.')
    this.name = 'KanjiDataImportError'
    this.errors = errors
  }
}

/** Valida y convierte los registros, conservando su orden y la entrada original. */
export function importKanjiRecords(input: unknown): Kanji[] {
  const validation = validateKanjiRecords(input)
  if (!validation.valid) {
    throw new KanjiDataImportError(validation.errors)
  }

  try {
    return (input as KanjiRecord[]).map((record) => new Kanji(record))
  } catch {
    throw new KanjiDataImportError([{
      index: -1,
      field: '$',
      code: 'INVALID_TYPE',
      message: 'El catálogo validado no se pudo convertir a entidades de kanji.',
    }])
  }
}
