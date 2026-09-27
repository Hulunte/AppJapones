import * as React from 'react'
import type { Kanji } from '../../domain/kanji/Kanji'
import type { ProgressRepository } from '../../data/repositories/ProgressRepository'
import { startFirstExposure } from '../../learning/startFirstExposure'
import { FirstExposureScreen } from '../screens/FirstExposureScreen'

export type FirstExposureFlowProps = {
  kanji: Kanji
  repository: ProgressRepository
  onStartKanaExercise: (kanjiId: string) => void
  onBackToHome?: () => void
  isReturningHome?: boolean
  returnHomeError?: string | null
}

export async function startKanaExerciseAfterFirstExposure(
  kanjiId: string,
  repository: ProgressRepository,
  onStartKanaExercise: (kanjiId: string) => void,
): Promise<void> {
  await startFirstExposure(kanjiId, Date.now(), repository)
  onStartKanaExercise(kanjiId)
}

export function FirstExposureError({ message }: { message: string | null }) {
  return message !== null ? <p role="alert">{message}</p> : null
}

/** Coordina la primera exposición persistida con el inicio del ejercicio con kana. */
export function FirstExposureFlow({
  kanji,
  repository,
  onStartKanaExercise,
  onBackToHome,
  isReturningHome = false,
  returnHomeError = null,
}: FirstExposureFlowProps) {
  const [error, setError] = React.useState<string | null>(null)

  const handleContinue = async () => {
    setError(null)

    try {
      await startKanaExerciseAfterFirstExposure(kanji.id, repository, onStartKanaExercise)
    } catch {
      setError('No se pudo iniciar el ejercicio con kana. Inténtalo de nuevo.')
    }
  }

  return (
    <>
      <FirstExposureScreen
        kanji={kanji}
        onContinue={handleContinue}
        onBackToHome={onBackToHome}
        isReturningHome={isReturningHome}
        returnHomeError={returnHomeError}
      />
      <FirstExposureError message={error} />
    </>
  )
}
