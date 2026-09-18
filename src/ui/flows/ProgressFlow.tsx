import * as React from 'react'
import type { AnswerHistoryRepository } from '../../data/repositories/AnswerHistoryRepository'
import type { ProgressRepository } from '../../data/repositories/ProgressRepository'
import { getProgressSummary, type ProgressSummary } from '../../learning/getProgressSummary'
import { ProgressScreen } from '../screens/ProgressScreen'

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

export function ProgressFlowContent({ summary, hasError }: ProgressFlowContentProps) {
  if (hasError) {
    return <p role="alert">No se pudo cargar el resumen de progreso.</p>
  }

  if (summary === null) {
    return <p role="status" aria-live="polite">Cargando resumen de progreso.</p>
  }

  return <ProgressScreen summary={summary} />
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

  React.useEffect(() => {
    let isCurrent = true
    setSummary(null)
    setHasError(false)

    void loadProgressSummary({ progressRepository, answerHistoryRepository, now }).then(
      (loadedSummary) => { if (isCurrent) setSummary(loadedSummary) },
      () => { if (isCurrent) setHasError(true) },
    )

    return () => { isCurrent = false }
  }, [answerHistoryRepository, now, progressRepository, refreshKey])

  return <ProgressFlowContent summary={summary} hasError={hasError} />
}
