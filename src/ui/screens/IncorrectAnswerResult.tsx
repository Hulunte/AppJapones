import type { StudyResult } from '../../learning/StudySession'
import { AnswerFeedback } from '../components/AnswerFeedback'
import '../accessibility/accessibility.css'

export type IncorrectAnswerResultProps = {
  result: StudyResult
  onContinue: () => void
  disabled?: boolean
}

function hasIncorrectAnswerDetails(
  result: StudyResult,
): result is StudyResult & {
  character: string
  submittedAnswer: string
  correctReading: string
  meaningEs: string
  nextReviewAt: number
} {
  return (
    typeof result.character === 'string'
    && typeof result.submittedAnswer === 'string'
    && typeof result.correctReading === 'string'
    && typeof result.meaningEs === 'string'
    && typeof result.nextReviewAt === 'number'
    && Number.isFinite(result.nextReviewAt)
  )
}

/** Muestra un error ya persistido, sin volver a registrar ni avanzar la sesión. */
export function IncorrectAnswerResult({ result, onContinue, disabled = false }: IncorrectAnswerResultProps) {
  if (!hasIncorrectAnswerDetails(result)) {
    return <main role="alert">El resultado de estudio no es válido para una respuesta incorrecta.</main>
  }

  return (
    <main>
      <AnswerFeedback status="incorrect" />
      <h1>{result.character}</h1>
      <p>{result.submittedAnswer}</p>
      <p>{result.correctReading}</p>
      <p>{result.meaningEs}</p>
      <p role="status">Próximo repaso: {new Date(result.nextReviewAt).toLocaleString('es-ES')}</p>
      <button type="button" onClick={onContinue} disabled={disabled} autoFocus>Continuar</button>
    </main>
  )
}
