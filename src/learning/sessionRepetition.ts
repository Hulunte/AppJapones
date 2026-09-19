import type { Kanji } from '../domain/kanji/Kanji'

const RECENT_ERROR_WINDOW_MS = 10 * 60 * 1000

export type SessionSelection = {
  kanjiId: string
  selectedAt: number
  sequence: number
}

export type SessionAnswer = {
  kanjiId: string
  isCorrect: boolean
  answeredAt: number
  sequence: number
}

/** Error de validación de los datos de repetición de una sesión. */
export class SessionRepetitionError extends Error {
  public constructor(
    public readonly index: number,
    public readonly field: string,
    public readonly reason: string,
  ) {
    super(`Índice ${index}, campo "${field}": ${reason}`)
    this.name = 'SessionRepetitionError'
  }
}

/**
 * Excluye repeticiones entre las tres últimas selecciones, salvo que el kanji
 * tenga un error reciente que requiera atención inmediata.
 */
export function filterUnnecessaryRepetitions(
  candidates: readonly Kanji[],
  selections: readonly SessionSelection[],
  answers: readonly SessionAnswer[],
  now: number,
): Kanji[] {
  validateSelections(selections, now)
  validateAnswers(answers, now)

  const recentlySelectedIds = new Set(
    [...selections]
      .sort(compareSelectionsByRecency)
      .slice(0, 3)
      .map((selection) => selection.kanjiId),
  )
  const recentErrorIds = getRecentErrorIds(answers, now)
  const availableCandidates = candidates.filter(
    (candidate) =>
      !recentlySelectedIds.has(candidate.id) || recentErrorIds.has(candidate.id),
  )

  return availableCandidates.length > 0 ? availableCandidates : [...candidates]
}

function validateSelections(selections: readonly SessionSelection[], now: number): void {
  const sequences = new Set<number>()

  selections.forEach((selection, index) => {
    validateEntry(selection, index)
    validateKanjiId(selection.kanjiId, index)
    validateTimestamp(selection.selectedAt, 'selectedAt', index, now)
    validateSequence(selection.sequence, index, sequences)
  })
}

function validateAnswers(answers: readonly SessionAnswer[], now: number): void {
  const sequences = new Set<number>()

  answers.forEach((answer, index) => {
    validateEntry(answer, index)
    validateKanjiId(answer.kanjiId, index)

    if (typeof answer.isCorrect !== 'boolean') {
      throw new SessionRepetitionError(index, 'isCorrect', 'debe ser un booleano')
    }

    validateTimestamp(answer.answeredAt, 'answeredAt', index, now)
    validateSequence(answer.sequence, index, sequences)
  })

  const orderedSequences = [...sequences].sort((left, right) => left - right)
  if (orderedSequences.some((sequence, index) => sequence !== index + 1)) {
    const invalidSequence = orderedSequences.findIndex((sequence, index) => sequence !== index + 1)
    const sequence = orderedSequences[invalidSequence]
    const answerIndex = answers.findIndex((answer) => answer.sequence === sequence)
    throw new SessionRepetitionError(
      answerIndex,
      'sequence',
      'debe aumentar en 1 por cada respuesta de la sesión',
    )
  }
}

function validateEntry(entry: unknown, index: number): void {
  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
    throw new SessionRepetitionError(index, '$', 'debe ser un objeto de sesión')
  }
}

function validateKanjiId(kanjiId: unknown, index: number): void {
  if (typeof kanjiId !== 'string' || kanjiId.trim().length === 0) {
    throw new SessionRepetitionError(index, 'kanjiId', 'debe ser una cadena no vacía')
  }
}

function validateTimestamp(value: unknown, field: string, index: number, now: number): void {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new SessionRepetitionError(
      index,
      field,
      'debe ser un timestamp Unix en milisegundos entero mayor que 0',
    )
  }

  if (value > now) {
    throw new SessionRepetitionError(index, field, 'no puede ser mayor que now')
  }
}

function validateSequence(sequence: unknown, index: number, sequences: Set<number>): void {
  if (typeof sequence !== 'number' || !Number.isInteger(sequence) || sequence <= 0) {
    throw new SessionRepetitionError(index, 'sequence', 'debe ser un entero positivo')
  }

  if (sequences.has(sequence)) {
    throw new SessionRepetitionError(index, 'sequence', 'no puede repetirse dentro de la sesión')
  }

  sequences.add(sequence)
}

function getRecentErrorIds(answers: readonly SessionAnswer[], now: number): Set<string> {
  const recentErrors = [...answers]
    .sort(compareAnswersByRecency)
    .filter(
      (answer) =>
        !answer.isCorrect && now - answer.answeredAt <= RECENT_ERROR_WINDOW_MS,
    )

  return new Set(recentErrors.map((answer) => answer.kanjiId))
}

function compareSelectionsByRecency(left: SessionSelection, right: SessionSelection): number {
  return right.selectedAt - left.selectedAt || right.sequence - left.sequence
}

function compareAnswersByRecency(left: SessionAnswer, right: SessionAnswer): number {
  return right.answeredAt - left.answeredAt || right.sequence - left.sequence
}
