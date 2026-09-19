import { useRef, useState } from 'react'
import type { StudyPrompt, StudyResult, SubmitAnswerCommand } from '../../learning/StudySession'
import { AnswerFeedback } from '../components/AnswerFeedback'
import { ErrorMessage } from '../components/ErrorMessage'
import { RomajiInput } from '../components/RomajiInput'
import '../accessibility/accessibility.css'

export type NoKanaExerciseScreenProps = {
  prompt: StudyPrompt
  onSubmit: (command: SubmitAnswerCommand) => Promise<StudyResult>
  onResult: (result: StudyResult) => void
}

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
}: NoKanaExerciseScreenProps) {
  const [value, setValue] = useState('')
  const [disabled, setDisabled] = useState(false)
  const [hasSubmitError, setHasSubmitError] = useState(false)
  const isSubmitting = useRef(false)

  if (prompt.state !== 'no-kana' && prompt.state !== 'review') {
    return <main><p role="alert">Este ejercicio no está disponible para el estado de aprendizaje actual.</p></main>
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
    <main>
      <AnswerFeedback status="question" />
      <h1>{prompt.character}</h1>
      <RomajiInput
        value={value}
        onChange={setValue}
        onSubmit={handleSubmit}
        disabled={disabled}
        autoFocus
      />
      <button type="button" onClick={handleSubmit} disabled={disabled}>Responder</button>
      {hasSubmitError
        ? <ErrorMessage message="No se pudo guardar tu progreso. Inténtalo de nuevo." onRetry={handleSubmit} />
        : null}
    </main>
  )
}
