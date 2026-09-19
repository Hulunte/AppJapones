import * as React from 'react'
import type { AnswerHistoryRepository } from '../../data/repositories/AnswerHistoryRepository'
import type { ProgressRepository } from '../../data/repositories/ProgressRepository'
import { getProgressSummary, type ProgressSummary } from '../../learning/getProgressSummary'
import { ProgressScreen } from '../screens/ProgressScreen'
import { ErrorMessage } from '../components/ErrorMessage'

export type ProgressFlowProps = {
  progressRepository: ProgressRepository
  answerHistoryRepository: AnswerHistoryRepository
  now?: () => number
  /** Cámbialo al volver de StudyFlow para volver a consultar el resumen persistido. */
  refreshKey?: unknown
}

export type ProgressFlowContentProps = {
  summary: ProgressSummary | null
  hasError: boolean
  onRetry?: () => void
}

type ProgressSummaryLoaderDependencies = Pick<
  ProgressFlowProps,
  'progressRepository' | 'answerHistoryRepository' | 'now'
>

/** Obtiene el resumen real con el instante de carga actual. */
export function loadProgressSummary({
  progressRepository,
  answerHistoryRepository,
  now = Date.now,
}: ProgressSummaryLoaderDependencies): Promise<ProgressSummary> {
  return getProgressSummary(progressRepository, answerHistoryRepository, now())
}

export function ProgressFlowContent({ summary, hasError, onRetry }: ProgressFlowContentProps) {
  if (summary === null && !hasError) {
    return <p role="status" aria-live="polite">Cargando resumen de progreso.</p>
  }

  return (
    <>
      {summary === null ? null : <ProgressScreen summary={summary} />}
      {hasError
        ? <ErrorMessage message="No se pudo guardar tu progreso. Inténtalo de nuevo." onRetry={onRetry} />
        : null}
    </>
  )
}

/** Carga el resumen al montarse y cada vez que la navegación vuelve de StudyFlow. */
export function ProgressFlow({
  progressRepository,
  answerHistoryRepository,
  now = Date.now,
  refreshKey,
}: ProgressFlowProps) {
  const [summary, setSummary] = React.useState<ProgressSummary | null>(null)
  const [hasError, setHasError] = React.useState(false)
  const [retryKey, setRetryKey] = React.useState(0)

  React.useEffect(() => {
    let isCurrent = true
    setHasError(false)

    void loadProgressSummary({ progressRepository, answerHistoryRepository, now }).then(
      (loadedSummary) => { if (isCurrent) setSummary(loadedSummary) },
      () => { if (isCurrent) setHasError(true) },
    )

    return () => { isCurrent = false }
  }, [answerHistoryRepository, now, progressRepository, refreshKey, retryKey])

  return <ProgressFlowContent summary={summary} hasError={hasError} onRetry={() => setRetryKey((key) => key + 1)} />
}
