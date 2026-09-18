import {
  normalizeRomaji,
  type TargetReading,
} from '../domain/kanji/TargetReading'

export type AnswerEvaluation = {
  isCorrect: boolean
  normalizedAnswer: string
}

/**
 * Evalúa una respuesta de romaji sin modificar el estado de aprendizaje.
 */
export function evaluateAnswer(
  answer: string,
  targetReading: TargetReading,
): AnswerEvaluation {
  const normalizedAnswer = normalizeRomaji(answer)
  const isCorrect =
    normalizedAnswer.length > 0 &&
    (normalizedAnswer === targetReading.romaji ||
      targetReading.acceptedEquivalents.includes(normalizedAnswer))

  return { isCorrect, normalizedAnswer }
}
