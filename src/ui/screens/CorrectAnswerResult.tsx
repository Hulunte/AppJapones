import type { StudyResult } from '../../learning/StudySession'

export type CorrectAnswerResultProps = {
  result: StudyResult
  onContinue: () => void
  disabled?: boolean
}

function hasCorrectAnswerDetails(
  result: StudyResult,
): result is StudyResult & {
  character: string
  targetReading: { romaji: string }
  meaningEs: string
} {
  return (
    result.isCorrect === true
    && typeof result.character === 'string'
    && typeof result.targetReading?.romaji === 'string'
    && typeof result.meaningEs === 'string'
  )
}

/** Muestra un resultado correcto que ya ha sido resuelto y persistido por la sesión. */
export function CorrectAnswerResult({ result, onContinue, disabled = false }: CorrectAnswerResultProps) {
  if (!hasCorrectAnswerDetails(result)) {
    return <main role="alert">El resultado de estudio no es válido para una respuesta correcta.</main>
  }

  return (
    <main>
      <h1>Respuesta correcta</h1>
      <p>{result.character}</p>
      <p>{result.targetReading.romaji}</p>
      <p>{result.meaningEs}</p>
      <button type="button" onClick={onContinue} disabled={disabled}>Continuar</button>
    </main>
  )
}
