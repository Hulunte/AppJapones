import type { StudyResult } from '../../learning/StudySession'
import { AnswerFeedback } from '../components/AnswerFeedback'
import { AppShell } from '../components/AppShell'
import { AxolotlMascot } from '../components/AxolotlMascot'
import { PrimaryButton } from '../components/PrimaryButton'
import { StudyHomeButton } from '../components/StudyHomeButton'
import './StudyScreens.css'

export type CorrectAnswerResultProps = {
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
export function CorrectAnswerResult({
  result,
  onContinue,
  disabled = false,
  onBackToHome,
  isReturningHome = false,
  returnHomeError = null,
}: CorrectAnswerResultProps) {
  if (!hasCorrectAnswerDetails(result)) {
    return (
      <AppShell title="Resultado no disponible" navigationItems={studyNavigation}>
        <p role="alert">El resultado de estudio no es válido para una respuesta correcta.</p>
      </AppShell>
    )
  }

  return (
    <AppShell title="¡Muy bien!" navigationItems={studyNavigation}>
      <div className="study-screen">
        <section className="study-screen__content" aria-label="Kanji respondido correctamente">
          <div className="study-screen__mascot">
            <AxolotlMascot size="sm" mood="celebrating" />
          </div>
          <div className="study-screen__prompt">
            <p className="study-screen__eyebrow">Respuesta correcta</p>
            <p className="study-screen__kanji" lang="ja">{result.character}</p>
          </div>
        </section>

        <section className="study-screen__help" aria-label="Detalles de la respuesta">
          <div className="study-screen__feedback"><AnswerFeedback status="correct" /></div>
          <dl className="study-screen__details">
            <dt>Lectura</dt>
            <dd>{result.targetReading.romaji}</dd>
            <dt>Significado</dt>
            <dd>{result.meaningEs}</dd>
          </dl>
        </section>

        <div className="study-screen__action">
          <PrimaryButton onClick={onContinue} disabled={disabled} autoFocus>Continuar</PrimaryButton>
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
