import type { StudyResult } from '../../learning/StudySession'
import { AnswerFeedback } from '../components/AnswerFeedback'
import { AppShell } from '../components/AppShell'
import { AxolotlMascot } from '../components/AxolotlMascot'
import { PrimaryButton } from '../components/PrimaryButton'
import { StudyHomeButton } from '../components/StudyHomeButton'
import './StudyScreens.css'

export type IncorrectAnswerResultProps = {
  result: StudyResult
  onContinue: () => void
  disabled?: boolean
  onBackToHome?: () => void
  isReturningHome?: boolean
  returnHomeError?: string | null
}

const studyNavigation = [
  { label: 'Estudio', href: '#estudio', current: true },
] as const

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
export function IncorrectAnswerResult({
  result,
  onContinue,
  disabled = false,
  onBackToHome,
  isReturningHome = false,
  returnHomeError = null,
}: IncorrectAnswerResultProps) {
  if (!hasIncorrectAnswerDetails(result)) {
    return (
      <AppShell title="Resultado no disponible" navigationItems={studyNavigation}>
        <p role="alert">El resultado de estudio no es válido para una respuesta incorrecta.</p>
      </AppShell>
    )
  }

  return (
    <AppShell title="Sigue practicando" navigationItems={studyNavigation}>
      <div className="study-screen">
        <section className="study-screen__content" aria-label="Kanji que necesita práctica">
          <div className="study-screen__mascot">
            <AxolotlMascot size="sm" mood="encouraging" />
          </div>
          <div className="study-screen__prompt">
            <p className="study-screen__eyebrow">Vamos a repasarlo</p>
            <p className="study-screen__kanji" lang="ja">{result.character}</p>
          </div>
        </section>

        <section className="study-screen__help" aria-label="Corrección de la respuesta">
          <div className="study-screen__feedback"><AnswerFeedback status="incorrect" /></div>
          <p className="study-screen__answer">Tu respuesta: <strong>{result.submittedAnswer}</strong></p>
          <dl className="study-screen__details">
            <dt>Lectura correcta</dt>
            <dd>{result.correctReading}</dd>
            <dt>Significado</dt>
            <dd>{result.meaningEs}</dd>
          </dl>
          <p role="status">Próximo repaso: {new Date(result.nextReviewAt).toLocaleString('es-ES')}</p>
          <p role="status">
            Un error puede ser una buena señal para tomar un descanso. Puedes volver al inicio o seguir practicando.
          </p>
        </section>

        <div className="study-screen__action">
          <PrimaryButton onClick={onContinue} disabled={disabled} autoFocus>Seguir practicando</PrimaryButton>
          {onBackToHome === undefined ? null : (
            <StudyHomeButton
              onClick={onBackToHome}
              disabled={isReturningHome}
              error={returnHomeError}
            />
          )}
        </div>
      </div>
    </AppShell>
  )
}
