import { useRef, useState } from 'react'
import type { StudyPrompt, SubmitAnswerCommand } from '../../learning/StudySession'
import { AnswerFeedback } from '../components/AnswerFeedback'
import { AppShell } from '../components/AppShell'
import { AxolotlMascot } from '../components/AxolotlMascot'
import { ErrorMessage } from '../components/ErrorMessage'
import { PrimaryButton } from '../components/PrimaryButton'
import { RomajiInput } from '../components/RomajiInput'
import { StudyHomeButton } from '../components/StudyHomeButton'
import './StudyScreens.css'

export type KanaExerciseScreenProps = {
  prompt: StudyPrompt
  onSubmit: (command: SubmitAnswerCommand) => Promise<void>
  onBackToHome?: () => void
  isReturningHome?: boolean
  returnHomeError?: string | null
}

const studyNavigation = [
  { label: 'Estudio', href: '#estudio', current: true },
] as const

/** Solicita la lectura en romaji mientras la ayuda kana está disponible. */
export function KanaExerciseScreen({
  prompt,
  onSubmit,
  onBackToHome,
  isReturningHome = false,
  returnHomeError = null,
}: KanaExerciseScreenProps) {
  const [value, setValue] = useState('')
  const [disabled, setDisabled] = useState(false)
  const [hasSubmitError, setHasSubmitError] = useState(false)
  const isSubmitting = useRef(false)

  if (prompt.state !== 'kana') {
    return null
  }

  const handleSubmit = async () => {
    if (isSubmitting.current) {
      return
    }

    isSubmitting.current = true
    setDisabled(true)
    try {
      await onSubmit({ kanjiId: prompt.kanjiId, answer: value })
      setValue('')
      setHasSubmitError(false)
    } catch {
      setHasSubmitError(true)
    } finally {
      isSubmitting.current = false
      setDisabled(false)
    }
  }

  return (
    <AppShell title="Practica con ayuda" navigationItems={studyNavigation}>
      <div className="study-screen">
        <section className="study-screen__content" aria-label="Kanji del ejercicio">
          <div className="study-screen__mascot">
            <AxolotlMascot size="sm" mood="encouraging" />
          </div>
          <div className="study-screen__prompt">
            <p className="study-screen__eyebrow">¿Cómo se lee?</p>
            <p className="study-screen__kanji" lang="ja">{prompt.character}</p>
          </div>
        </section>

        <section className="study-screen__help" aria-label="Ayuda del ejercicio">
          <div className="study-screen__feedback"><AnswerFeedback status="question" /></div>
          {prompt.showKana ? <p className="study-screen__reading" lang="ja">{prompt.targetReading.kana}</p> : null}
        </section>

        <div className="study-screen__action">
          <RomajiInput
            value={value}
            onChange={setValue}
            onSubmit={handleSubmit}
            disabled={disabled}
            autoFocus
          />
          <PrimaryButton onClick={handleSubmit} disabled={disabled}>Responder</PrimaryButton>
          {onBackToHome === undefined ? null : (
            <StudyHomeButton
              onClick={onBackToHome}
              disabled={isReturningHome}
              error={returnHomeError}
            />
          )}
          {hasSubmitError
            ? <ErrorMessage message="No se pudo guardar tu progreso. Inténtalo de nuevo." onRetry={() => { void handleSubmit() }} />
            : null}
        </div>
      </div>
    </AppShell>
  )
}
