/**
 * Forma persistible del significado principal en español.
 */
export interface MeaningEsData {
  readonly text: string
}

const RESERVED_MARKERS = /TODO|TBD|UNKNOWN|N\/A|PLACEHOLDER|TEST|FIXME/i

/**
 * Significado principal en español de un kanji.
 */
export class MeaningEs implements MeaningEsData {
  public readonly text: string

  public constructor(data: MeaningEsData) {
    validateMeaningEsData(data)

    this.text = data.text.trim()

    Object.freeze(this)
  }

  public static fromJSON(data: unknown): MeaningEs {
    return new MeaningEs(asMeaningEsData(data))
  }

  public toJSON(): MeaningEsData {
    return { text: this.text }
  }
}

function asMeaningEsData(data: unknown): MeaningEsData {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new TypeError('Los datos del significado en español deben ser un objeto.')
  }

  const record = data as Record<string, unknown>

  return { text: record.text as string }
}

function validateMeaningEsData(data: MeaningEsData): void {
  if (typeof data !== 'object' || data === null) {
    throw new TypeError('Los datos del significado en español deben ser un objeto.')
  }

  if (typeof data.text !== 'string') {
    throw new TypeError('text debe ser un string.')
  }

  const text = data.text.trim()

  if (text.length === 0) {
    throw new TypeError('text debe ser un string no vacío.')
  }

  if (text.length > 200) {
    throw new RangeError('text debe tener entre 1 y 200 caracteres.')
  }

  if (/\r|\n/.test(text)) {
    throw new RangeError('text no puede contener saltos de línea.')
  }

  if (RESERVED_MARKERS.test(text)) {
    throw new RangeError('text no puede contener marcadores reservados.')
  }
}
