import { useState } from 'react'
import type { StudyPrompt, SubmitAnswerCommand } from '../../learning/StudySession'
import { AnswerFeedback } from '../components/AnswerFeedback'
import { RomajiInput } from '../components/RomajiInput'

export type KanaExerciseScreenProps = {
  prompt: StudyPrompt
  onSubmit: (command: SubmitAnswerCommand) => Promise<void>
}

/** Solicita la lectura en romaji mientras la ayuda kana está disponible. */
export function KanaExerciseScreen({ prompt, onSubmit }: KanaExerciseScreenProps) {
  const [value, setValue] = useState('')
  const [disabled, setDisabled] = useState(false)

  if (prompt.state !== 'kana') {
    return null
  }

  const handleSubmit = () => {
    if (disabled) {
      return
    }

    setDisabled(true)
    void onSubmit({ kanjiId: prompt.kanjiId, answer: value }).finally(() => {
      setDisabled(false)
    })
  }

  return (
    <main>
      <AnswerFeedback status="question" />
      <p>{prompt.character}</p>
      {prompt.showKana ? <p>{prompt.targetReading.kana}</p> : null}
      <RomajiInput
        value={value}
        onChange={setValue}
        onSubmit={handleSubmit}
        disabled={disabled}
        autoFocus
      />
      <button type="button" onClick={handleSubmit} disabled={disabled}>Responder</button>
    </main>
  )
}
