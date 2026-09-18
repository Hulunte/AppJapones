/**
 * Forma persistible de una lectura objetivo.
 */
export interface TargetReadingData {
  readonly romaji: string
  readonly kana: string
  readonly acceptedEquivalents: readonly string[]
}

/**
 * Lectura que el usuario debe recordar para un kanji.
 */
export class TargetReading {
  public readonly romaji: string
  public readonly kana: string
  public readonly acceptedEquivalents: readonly string[]

  public constructor(data: TargetReadingData) {
    validateTargetReadingData(data)

    this.romaji = normalizeRomaji(data.romaji)
    this.kana = data.kana
    this.acceptedEquivalents = Object.freeze(
      data.acceptedEquivalents.map(normalizeRomaji),
    )

    Object.freeze(this)
  }

  public static fromJSON(data: unknown): TargetReading {
    return new TargetReading(asTargetReadingData(data))
  }

  public toJSON(): TargetReadingData {
    return {
      romaji: this.romaji,
      kana: this.kana,
      acceptedEquivalents: [...this.acceptedEquivalents],
    }
  }
}

/**
 * Normaliza solamente las diferencias de mayúsculas y espacios laterales.
 */
export function normalizeRomaji(value: string): string {
  return value.trim().toLowerCase()
}

/**
 * Determina si una respuesta coincide con la lectura canónica o con una
 * equivalencia declarada explícitamente para ella.
 */
export function matchesRomajiAnswer(
  answer: string,
  targetReading: TargetReading,
): boolean {
  const normalizedAnswer = normalizeRomaji(answer)

  return (
    normalizedAnswer === targetReading.romaji ||
    targetReading.acceptedEquivalents.includes(normalizedAnswer)
  )
}

function asTargetReadingData(data: unknown): TargetReadingData {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new TypeError('Los datos de lectura objetivo deben ser un objeto.')
  }

  const record = data as Record<string, unknown>

  return {
    romaji: record.romaji as string,
    kana: record.kana as string,
    acceptedEquivalents: record.acceptedEquivalents as readonly string[],
  }
}

function validateTargetReadingData(data: TargetReadingData): void {
  if (typeof data !== 'object' || data === null) {
    throw new TypeError('Los datos de lectura objetivo deben ser un objeto.')
  }

  validateNonEmptyString(data.romaji, 'romaji')
  validateNonEmptyString(data.kana, 'kana')

  if (!Array.isArray(data.acceptedEquivalents)) {
    throw new TypeError('acceptedEquivalents debe ser una lista.')
  }

  const normalizedRomaji = normalizeRomaji(data.romaji)
  for (const equivalent of data.acceptedEquivalents) {
    validateNonEmptyString(equivalent, 'acceptedEquivalents')

    if (normalizeRomaji(equivalent) === normalizedRomaji) {
      throw new RangeError(
        'acceptedEquivalents no puede incluir la lectura canónica.',
      )
    }
  }
}

function validateNonEmptyString(value: unknown, field: string): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${field} debe ser un string no vacío.`)
  }
}
