import * as React from 'react'
import { KanjiDataImportError } from '../../data/kanji/KanjiDataImporter'
import type {
  StudyPrompt,
  StudyResult,
  StudySession,
  SubmitAnswerCommand,
} from '../../learning/StudySession'
import type { ProgressRepository } from '../../data/repositories/ProgressRepository'
import type { Kanji } from '../../domain/kanji/Kanji'
import { CorrectAnswerResult } from '../screens/CorrectAnswerResult'
import { IncorrectAnswerResult } from '../screens/IncorrectAnswerResult'
import { KanaExerciseScreen } from '../screens/KanaExerciseScreen'
import { NoKanaExerciseScreen } from '../screens/NoKanaExerciseScreen'
import { StudyCompleteScreen } from '../screens/StudyCompleteScreen'
import { ErrorMessage } from '../components/ErrorMessage'
import { FirstExposureFlow } from './FirstExposureFlow'

export type StudyFlowProps = {
  session: StudySession
  kanji: readonly Kanji[]
  repository: ProgressRepository
  onBack?: () => void
  onDiagnostic?: (code: string) => void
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

type EndSessionHandlerOptions = {
  session: StudySession
  now: () => Date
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

/** Finaliza una sesión una sola vez y sólo navega al terminar correctamente. */
export function createEndSessionHandler({
  session,
  now,
  onComplete,
  onError,
  onPendingChange,
}: EndSessionHandlerOptions): () => Promise<void> {
  let isPending = false

  return async () => {
    if (isPending) {
      return
    }

    isPending = true
    onPendingChange(true)
    try {
      await session.end(now())
      onComplete()
    } catch {
      onError()
    } finally {
      isPending = false
      onPendingChange(false)
    }
  }
}

/** Coordina la sesión; las pantallas sólo presentan y envían acciones del usuario. */
export function StudyFlow({
  session,
  kanji,
  repository,
  onBack,
  onDiagnostic = defaultDiagnostic,
}: StudyFlowProps) {
  const [view, setView] = React.useState<StudyView>({ kind: 'loading' })
  const [nextError, setNextError] = React.useState<string | null>(null)
  const [startError, setStartError] = React.useState<'catalog' | 'session' | null>(null)
  const [startRetryKey, setStartRetryKey] = React.useState(0)
  const [isAdvancing, setIsAdvancing] = React.useState(false)
  const [endError, setEndError] = React.useState<string | null>(null)
  const [isEnding, setIsEnding] = React.useState(false)
  const hasEnded = React.useRef(false)
  const resultContainerRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (view.kind === 'result') {
      resultContainerRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    }
  }, [view])

  const showPrompt = React.useCallback((prompt: StudyPrompt) => {
    if (!hasEnded.current) {
      setView({ kind: 'prompt', prompt })
    }
  }, [])
  const showComplete = React.useCallback(() => {
    hasEnded.current = true
    setView({ kind: 'complete' })
  }, [])
  const showNextError = React.useCallback(() => {
    setNextError('No se pudo recuperar la sesión.')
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
  const handleEndPendingChange = React.useCallback((isPending: boolean) => {
    setIsEnding(isPending)
    if (isPending) {
      setEndError(null)
    }
  }, [])
  const handleEndError = React.useCallback(() => {
    setEndError('No se pudo volver al inicio. Inténtalo de nuevo.')
  }, [])
  const returnHome = React.useCallback(() => {
    if (onBack === undefined) {
      showComplete()
      return
    }
    onBack()
  }, [onBack, showComplete])
  const handleEnd = React.useMemo(() => createEndSessionHandler({
    session,
    now: () => new Date(),
    onComplete: returnHome,
    onError: handleEndError,
    onPendingChange: handleEndPendingChange,
  }), [handleEndError, handleEndPendingChange, returnHome, session])

  React.useEffect(() => {
    let isCurrent = true

    void session.start(new Date()).then(
      (prompt) => {
        if (isCurrent) {
          if (!hasEnded.current) {
            setView(prompt === null ? { kind: 'complete' } : { kind: 'prompt', prompt })
          }
        }
      },
      (error: unknown) => {
        if (isCurrent) {
          setStartError(error instanceof KanjiDataImportError ? 'catalog' : 'session')
        }
      },
    )

    return () => { isCurrent = false }
  }, [session, startRetryKey])

  const submit = async (command: SubmitAnswerCommand): Promise<StudyResult> => {
    const result = await session.submit(command, new Date())
    setNextError(null)
    setView({ kind: 'result', result })
    return result
  }

  if (view.kind === 'loading') {
    if (startError === null) return null
    return (
      <ErrorMessage
        message={startError === 'catalog'
          ? 'No se pudieron cargar los datos de kanji.'
          : 'No se pudo recuperar la sesión.'}
        onRetry={() => {
          setStartError(null)
          setNextError(null)
          setEndError(null)
          setStartRetryKey((key) => key + 1)
        }}
        {...(startError === 'session' ? { onBack } : {})}
      />
    )
  }

  if (view.kind === 'complete') {
    return <StudyCompleteScreen {...(onBack === undefined ? {} : { onBackToSummary: onBack })} />
  }

  if (view.kind === 'result') {
    const ResultScreen = view.result.isCorrect ? CorrectAnswerResult : IncorrectAnswerResult
    return (
      <div ref={resultContainerRef}>
        <ResultScreen
          result={view.result}
          onContinue={handleContinue}
          disabled={isAdvancing}
          onBackToHome={() => { void handleEnd() }}
          isReturningHome={isEnding}
          returnHomeError={endError}
        />
        {nextError === null ? null : <ErrorMessage message={nextError} onRetry={() => { void handleContinue() }} onBack={onBack} />}
      </div>
    )
  }

  if (view.prompt.state === 'new') {
    const exposedKanji = kanji.find((item) => item.id === view.prompt.kanjiId)

    if (exposedKanji !== undefined) {
      return (
        <FirstExposureFlow
          kanji={exposedKanji}
          repository={repository}
          onStartKanaExercise={() => {
            setView({ kind: 'prompt', prompt: toKanaPrompt(view.prompt) })
          }}
          onBackToHome={() => { void handleEnd() }}
          isReturningHome={isEnding}
          returnHomeError={endError}
        />
      )
    }
  }

  if (view.prompt.state === 'kana') {
    return (
      <>
        <KanaExerciseScreen
          prompt={view.prompt}
          onSubmit={async (command) => { await submit(command) }}
          onBackToHome={() => { void handleEnd() }}
          isReturningHome={isEnding}
          returnHomeError={endError}
        />
      </>
    )
  }

  if (view.prompt.state === 'no-kana' || view.prompt.state === 'review') {
    return (
      <>
        <NoKanaExerciseScreen
          prompt={view.prompt}
          onSubmit={submit}
          onResult={() => undefined}
          onBackToHome={() => { void handleEnd() }}
          isReturningHome={isEnding}
          returnHomeError={endError}
        />
      </>
    )
  }

  return <UnavailableExercise onBack={onBack} onDiagnostic={onDiagnostic} />
}

function toKanaPrompt(prompt: StudyPrompt): StudyPrompt {
  return {
    kanjiId: prompt.kanjiId,
    character: prompt.character,
    targetReading: { kana: prompt.targetReading.kana },
    state: 'kana',
    showKana: true,
    showRomaji: false,
    showMeaning: false,
  }
}

function UnavailableExercise({
  onBack,
  onDiagnostic,
}: {
  onBack?: () => void
  onDiagnostic: (code: string) => void
}) {
  React.useEffect(() => {
    onDiagnostic('STUDY_EXERCISE_UNAVAILABLE')
  }, [onDiagnostic])

  return <ErrorMessage message="No hay un ejercicio disponible." onBack={onBack} />
}

function defaultDiagnostic(code: string): void {
  console.error(`[diagnostic] ${code}`)
}
