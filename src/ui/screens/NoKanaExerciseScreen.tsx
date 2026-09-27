import { useRef, useState } from 'react'
import type { StudyPrompt, StudyResult, SubmitAnswerCommand } from '../../learning/StudySession'
import { AnswerFeedback } from '../components/AnswerFeedback'
import { AppShell } from '../components/AppShell'
import { AxolotlMascot } from '../components/AxolotlMascot'
import { ErrorMessage } from '../components/ErrorMessage'
import { PrimaryButton } from '../components/PrimaryButton'
import { RomajiInput } from '../components/RomajiInput'
import { StudyHomeButton } from '../components/StudyHomeButton'
import './StudyScreens.css'

export type NoKanaExerciseScreenProps = {
  prompt: StudyPrompt
  onSubmit: (command: SubmitAnswerCommand) => Promise<StudyResult>
  onResult: (result: StudyResult) => void
  onBackToHome?: () => void
  isReturningHome?: boolean
  returnHomeError?: string | null
}

const studyNavigation = [
  { label: 'Estudio', href: '#estudio', current: true },
] as const

type SubmitNoKanaAnswerOptions = {
  command: SubmitAnswerCommand
  onSubmit: NoKanaExerciseScreenProps['onSubmit']
  onResult: NoKanaExerciseScreenProps['onResult']
  onFailure: () => void
}

/** Envía una respuesta y comunica el resultado, sin dejar rechazos sin controlar. */
export async function submitNoKanaAnswer({
  command,
  onSubmit,
  onResult,
  onFailure,
}: SubmitNoKanaAnswerOptions): Promise<void> {
  try {
    const result = await onSubmit(command)
    onResult(result)
  } catch {
    onFailure()
  }
}

/** Solicita la lectura en romaji sin mostrar ayudas de lectura ni significado. */
export function NoKanaExerciseScreen({
  prompt,
  onSubmit,
  onResult,
  onBackToHome,
  isReturningHome = false,
  returnHomeError = null,
}: NoKanaExerciseScreenProps) {
  const [value, setValue] = useState('')
  const [disabled, setDisabled] = useState(false)
  const [hasSubmitError, setHasSubmitError] = useState(false)
  const isSubmitting = useRef(false)

  if (prompt.state !== 'no-kana' && prompt.state !== 'review') {
    return (
      <AppShell title="Ejercicio no disponible" navigationItems={studyNavigation}>
        <p role="alert">Este ejercicio no está disponible para el estado de aprendizaje actual.</p>
      </AppShell>
    )
  }

  const handleSubmit = () => {
    if (isSubmitting.current) {
      return
    }

    isSubmitting.current = true
    setDisabled(true)
    void submitNoKanaAnswer({
      command: { kanjiId: prompt.kanjiId, answer: value },
      onSubmit,
      onResult: (result) => {
        setValue('')
        setHasSubmitError(false)
        onResult(result)
      },
      onFailure: () => setHasSubmitError(true),
    }).finally(() => {
      isSubmitting.current = false
      setDisabled(false)
    })
  }

  return (
    <AppShell title="Recuerda la lectura" navigationItems={studyNavigation}>
      <div className="study-screen">
        <section className="study-screen__content" aria-label="Kanji del ejercicio">
          <div className="study-screen__mascot">
            <AxolotlMascot size="sm" mood="encouraging" />
          </div>
          <div className="study-screen__prompt">
            <p className="study-screen__eyebrow">Sin pistas</p>
            <p className="study-screen__kanji" lang="ja">{prompt.character}</p>
          </div>
        </section>

        <section className="study-screen__help" aria-label="Instrucciones del ejercicio">
          <div className="study-screen__feedback"><AnswerFeedback status="question" /></div>
          <p>Recuerda la lectura sin ayuda y escríbela en romaji.</p>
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
            ? <ErrorMessage message="No se pudo guardar tu progreso. Inténtalo de nuevo." onRetry={handleSubmit} />
            : null}
        </div>
      </div>
    </AppShell>
  )
}
