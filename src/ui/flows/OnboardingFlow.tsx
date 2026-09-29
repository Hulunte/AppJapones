import * as React from 'react'
import type { AppSettingsRepository } from '../../data/repositories/AppSettingsRepository'
import { OnboardingScreen } from '../screens/OnboardingScreen'
import { ErrorMessage } from '../components/ErrorMessage'

export type OnboardingFlowProps = {
  settingsRepository: AppSettingsRepository
  children: React.ReactNode
}

type CompleteHandlerOptions = {
  settingsRepository: AppSettingsRepository
  onCompleted: () => void
  onError: () => void
  onPendingChange: (isSaving: boolean) => void
}

/** Guarda la confirmación antes de permitir que se muestre el flujo de estudio. */
export function createOnboardingCompleteHandler({
  settingsRepository,
  onCompleted,
  onError,
  onPendingChange,
}: CompleteHandlerOptions): () => Promise<void> {
  let isSaving = false

  return async () => {
    if (isSaving) {
      return
    }

    isSaving = true
    onPendingChange(true)
    try {
      const settings = await settingsRepository.get()
      await settingsRepository.save({ ...settings, onboardingCompleted: true })
      onCompleted()
    } catch {
      onError()
    } finally {
      isSaving = false
      onPendingChange(false)
    }
  }
}

/** Carga la configuración y bloquea StudyFlow hasta completar el onboarding. */
export function OnboardingFlow({ settingsRepository, children }: OnboardingFlowProps) {
  const [isLoading, setIsLoading] = React.useState(true)
  const [isCompleted, setIsCompleted] = React.useState(false)
  const [isSaving, setIsSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [loadError, setLoadError] = React.useState(false)
  const [retryKey, setRetryKey] = React.useState(0)

  React.useEffect(() => {
    let isCurrent = true
    void settingsRepository.get().then(
      (settings) => {
        if (isCurrent) {
          setIsCompleted(settings.onboardingCompleted === true)
          setLoadError(false)
          setIsLoading(false)
        }
      },
      () => {
        if (isCurrent) {
          setLoadError(true)
          setIsLoading(false)
        }
      },
    )
    return () => { isCurrent = false }
  }, [retryKey, settingsRepository])

  const handlePendingChange = React.useCallback((pending: boolean) => {
    setIsSaving(pending)
    if (pending) {
      setError(null)
    }
  }, [])
  const handleError = React.useCallback(() => {
    setError('No se pudo guardar tu progreso. Inténtalo de nuevo.')
  }, [])
  const handleCompleted = React.useCallback(() => {
    setIsCompleted(true)
  }, [])
  const handleStart = React.useMemo(() => createOnboardingCompleteHandler({
    settingsRepository,
    onCompleted: handleCompleted,
    onError: handleError,
    onPendingChange: handlePendingChange,
  }), [handleCompleted, handleError, handlePendingChange, settingsRepository])

  if (isLoading) {
    return null
  }

  if (loadError) {
    return <ErrorMessage message="No se pudo guardar tu progreso. Inténtalo de nuevo." onRetry={() => {
      setIsLoading(true)
      setRetryKey((key) => key + 1)
    }} />
  }

  if (isCompleted) {
    return <>{children}</>
  }

  return (
    <>
      <OnboardingScreen onStart={() => { void handleStart() }} isSaving={isSaving} error={null} />
      {error === null ? null : <ErrorMessage message={error} onRetry={() => { void handleStart() }} />}
    </>
  )
}
