import type { StudyPrompt, SubmitAnswerCommand } from '../../learning/StudySession'

export type KanaExerciseScreenProps = {
  prompt: StudyPrompt
  onSubmit: (command: SubmitAnswerCommand) => Promise<void>
}

/** Solicita la lectura en romaji mientras la ayuda kana está disponible. */
export function KanaExerciseScreen({ prompt, onSubmit }: KanaExerciseScreenProps) {
  if (prompt.state !== 'kana') {
    return null
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const answerField = event.currentTarget.elements.namedItem('answer') as HTMLInputElement

    void onSubmit({ kanjiId: prompt.kanjiId, answer: answerField.value })
  }

  return (
    <main>
      <p>{prompt.character}</p>
      {prompt.showKana ? <p>{prompt.targetReading.kana}</p> : null}
      <form onSubmit={handleSubmit}>
        <label htmlFor="kana-exercise-answer">Escribe la lectura en romaji</label>
        <input id="kana-exercise-answer" name="answer" type="text" autoComplete="off" />
        <button type="submit">Responder</button>
      </form>
    </main>
  )
}
