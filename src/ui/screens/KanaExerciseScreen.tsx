import { useRef, useState } from 'react'
import type { StudyPrompt, SubmitAnswerCommand } from '../../learning/StudySession'
import { AnswerFeedback } from '../components/AnswerFeedback'
import { ErrorMessage } from '../components/ErrorMessage'
import { RomajiInput } from '../components/RomajiInput'
import '../accessibility/accessibility.css'

export type KanaExerciseScreenProps = {
  prompt: StudyPrompt
  onSubmit: (command: SubmitAnswerCommand) => Promise<void>
}

/** Solicita la lectura en romaji mientras la ayuda kana está disponible. */
export function KanaExerciseScreen({ prompt, onSubmit }: KanaExerciseScreenProps) {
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
    <main>
      <AnswerFeedback status="question" />
      <h1>{prompt.character}</h1>
      {prompt.showKana ? <p>{prompt.targetReading.kana}</p> : null}
      <RomajiInput
        value={value}
        onChange={setValue}
        onSubmit={handleSubmit}
        disabled={disabled}
        autoFocus
      />
      <button type="button" onClick={handleSubmit} disabled={disabled}>Responder</button>
      {hasSubmitError
        ? <ErrorMessage message="No se pudo guardar tu progreso. Inténtalo de nuevo." onRetry={() => { void handleSubmit() }} />
        : null}
    </main>
  )
}
