/**
 * Forma persistible del significado principal en español.
 */
export interface MeaningEsData {
  readonly text: string
  readonly alternatives?: readonly string[]
}

const RESERVED_MARKERS = /(?:^|\s)(?:TBD|UNKNOWN|N\/A|PLACEHOLDER|TEST|FIXME)(?=\s|$)/i
const RESERVED_TODO = /(?:^|\s)TODO(?=\s|$)/

/**
 * Significado principal en español de un kanji.
 */
export class MeaningEs implements MeaningEsData {
  public readonly text: string
  public readonly alternatives: readonly string[]

  public constructor(data: MeaningEsData) {
    validateMeaningEsData(data)

    this.text = data.text.trim()
    this.alternatives = Object.freeze((data.alternatives ?? []).map((meaning) => meaning.trim()))

    Object.freeze(this)
  }

  public static fromJSON(data: unknown): MeaningEs {
    return new MeaningEs(asMeaningEsData(data))
  }

  public get all(): readonly string[] {
    return Object.freeze([this.text, ...this.alternatives])
  }

  public get displayText(): string {
    return this.all.join(', ')
  }

  public toJSON(): MeaningEsData {
    return this.alternatives.length === 0
      ? { text: this.text }
      : { text: this.text, alternatives: [...this.alternatives] }
  }
}

function asMeaningEsData(data: unknown): MeaningEsData {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new TypeError('Los datos del significado en español deben ser un objeto.')
  }

  const record = data as Record<string, unknown>

  return {
    text: record.text as string,
    alternatives: record.alternatives as readonly string[] | undefined,
  }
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

  if (RESERVED_MARKERS.test(text) || RESERVED_TODO.test(text)) {
    throw new RangeError('text no puede contener marcadores reservados.')
  }

  if (data.alternatives !== undefined && !Array.isArray(data.alternatives)) {
    throw new TypeError('alternatives debe ser un arreglo de strings.')
  }

  const normalizedMeanings = new Set([text.toLocaleLowerCase('es')])
  for (const alternative of data.alternatives ?? []) {
    validateAlternative(alternative)
    const normalized = alternative.trim().toLocaleLowerCase('es')
    if (normalizedMeanings.has(normalized)) {
      throw new RangeError('alternatives no puede contener significados duplicados.')
    }
    normalizedMeanings.add(normalized)
  }
}

function validateAlternative(value: unknown): asserts value is string {
  if (typeof value !== 'string') {
    throw new TypeError('Cada significado alternativo debe ser un string.')
  }

  const text = value.trim()
  if (text.length === 0 || text.length > 200 || /\r|\n/.test(text) || RESERVED_MARKERS.test(text) || RESERVED_TODO.test(text)) {
    throw new RangeError('Cada significado alternativo debe cumplir las reglas de text.')
  }
}
