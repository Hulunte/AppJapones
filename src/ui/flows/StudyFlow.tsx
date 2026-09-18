import * as React from 'react'
import type {
  StudyPrompt,
  StudyResult,
  StudySession,
  SubmitAnswerCommand,
} from '../../learning/StudySession'
import { CorrectAnswerResult } from '../screens/CorrectAnswerResult'
import { IncorrectAnswerResult } from '../screens/IncorrectAnswerResult'
import { KanaExerciseScreen } from '../screens/KanaExerciseScreen'
import { NoKanaExerciseScreen } from '../screens/NoKanaExerciseScreen'
import { StudyCompleteScreen } from '../screens/StudyCompleteScreen'

export type StudyFlowProps = {
  session: StudySession
}

type StudyView =
  | { kind: 'loading' }
  | { kind: 'prompt'; prompt: StudyPrompt }
  | { kind: 'result'; result: StudyResult }
  | { kind: 'complete' }

type NextExerciseHandlerOptions = {
  session: StudySession
  now: () => Date
  onPrompt: (prompt: StudyPrompt) => void
  onComplete: () => void
  onError: () => void
  onPendingChange: (isPending: boolean) => void
}

/** Crea un manejador que descarta clics repetidos hasta que next termina. */
export function createNextExerciseHandler({
  session,
  now,
  onPrompt,
  onComplete,
  onError,
  onPendingChange,
}: NextExerciseHandlerOptions): () => Promise<void> {
  let isPending = false

  return async () => {
    if (isPending) {
      return
    }

    isPending = true
    onPendingChange(true)

    try {
      const prompt = await session.next(now())
      if (prompt === null) {
        onComplete()
      } else {
        onPrompt(prompt)
      }
    } catch {
      onError()
    } finally {
      isPending = false
      onPendingChange(false)
    }
  }
}

/** Coordina la sesión; las pantallas sólo presentan y envían acciones del usuario. */
export function StudyFlow({ session }: StudyFlowProps) {
  const [view, setView] = React.useState<StudyView>({ kind: 'loading' })
  const [nextError, setNextError] = React.useState<string | null>(null)
  const [isAdvancing, setIsAdvancing] = React.useState(false)

  const showPrompt = React.useCallback((prompt: StudyPrompt) => {
    setView({ kind: 'prompt', prompt })
  }, [])
  const showComplete = React.useCallback(() => setView({ kind: 'complete' }), [])
  const showNextError = React.useCallback(() => {
    setNextError('No se pudo cargar el siguiente ejercicio. Inténtalo de nuevo.')
  }, [])
  const handlePendingChange = React.useCallback((isPending: boolean) => {
    setIsAdvancing(isPending)
    if (isPending) {
      setNextError(null)
    }
  }, [])
  const handleContinue = React.useMemo(() => createNextExerciseHandler({
    session,
    now: () => new Date(),
    onPrompt: showPrompt,
    onComplete: showComplete,
    onError: showNextError,
    onPendingChange: handlePendingChange,
  }), [handlePendingChange, session, showComplete, showNextError, showPrompt])

  React.useEffect(() => {
    let isCurrent = true

    void session.start(new Date()).then(
      (prompt) => {
        if (isCurrent) {
          setView(prompt === null ? { kind: 'complete' } : { kind: 'prompt', prompt })
        }
      },
      () => {
        if (isCurrent) {
          setNextError('No se pudo iniciar la sesión de estudio. Inténtalo de nuevo.')
        }
      },
    )

    return () => { isCurrent = false }
  }, [session])

  const submit = async (command: SubmitAnswerCommand): Promise<StudyResult> => {
    const result = await session.submit(command, new Date())
    setNextError(null)
    setView({ kind: 'result', result })
    return result
  }

  if (view.kind === 'loading') {
    return nextError === null ? null : <p role="alert">{nextError}</p>
  }

  if (view.kind === 'complete') {
    return <StudyCompleteScreen onBackToSummary={() => undefined} />
  }

  if (view.kind === 'result') {
    const ResultScreen = view.result.isCorrect ? CorrectAnswerResult : IncorrectAnswerResult
    return (
      <>
        <ResultScreen result={view.result} onContinue={handleContinue} disabled={isAdvancing} />
        {nextError === null ? null : <p role="alert">{nextError}</p>}
      </>
    )
  }

  if (view.prompt.state === 'kana') {
    return <KanaExerciseScreen prompt={view.prompt} onSubmit={async (command) => { await submit(command) }} />
  }

  if (view.prompt.state === 'no-kana') {
    return <NoKanaExerciseScreen prompt={view.prompt} onSubmit={submit} onResult={() => undefined} />
  }

  return <main role="alert">No hay una pantalla disponible para este ejercicio.</main>
}
