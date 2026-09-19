import type { StudyResult } from '../../learning/StudySession'
import { AnswerFeedback } from '../components/AnswerFeedback'
import '../accessibility/accessibility.css'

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
    typeof result.character === 'string'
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
      <AnswerFeedback status="correct" />
      <h1>{result.character}</h1>
      <p>{result.targetReading.romaji}</p>
      <p>{result.meaningEs}</p>
      <button type="button" onClick={onContinue} disabled={disabled} autoFocus>Continuar</button>
    </main>
  )
}
