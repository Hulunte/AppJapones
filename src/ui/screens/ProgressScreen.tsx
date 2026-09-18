import * as React from 'react'
import type { AnswerHistoryRepository } from '../../data/repositories/AnswerHistoryRepository'
import type { ProgressRepository } from '../../data/repositories/ProgressRepository'
import { getProgressSummary, type ProgressSummary } from '../../learning/getProgressSummary'

export type ProgressScreenProps = {
  summary: ProgressSummary
}

/** Vista pura del resumen; no accede a IndexedDB ni conserva contadores propios. */
export function ProgressScreen({ summary }: ProgressScreenProps) {
  return (
    <main>
      <p>Kanji dominados: {summary.masteredCount}</p>
      <p>Kanji en aprendizaje: {summary.learningCount}</p>
      <p>Repasos pendientes: {summary.pendingReviewsCount}</p>
      <p>Errores totales: {summary.totalErrors}</p>
    </main>
  )
}

export type ProgressScreenContainerProps = {
  progressRepository: ProgressRepository
  answerHistoryRepository: AnswerHistoryRepository
  now?: () => number
}

export type ProgressScreenContentProps = {
  summary: ProgressSummary | null
  hasError: boolean
}

export function ProgressScreenContent({ summary, hasError }: ProgressScreenContentProps) {
  if (hasError) {
    return <p role="alert">No se pudo cargar el resumen de progreso.</p>
  }

  if (summary === null) {
    return <p role="status" aria-live="polite">Cargando resumen de progreso.</p>
  }

  return <ProgressScreen summary={summary} />
}

/** Contenedor de navegación que carga el resumen persistido antes de mostrar la vista. */
export function ProgressScreenContainer({
  progressRepository,
  answerHistoryRepository,
  now = Date.now,
}: ProgressScreenContainerProps) {
  const [summary, setSummary] = React.useState<ProgressSummary | null>(null)
  const [error, setError] = React.useState(false)

  React.useEffect(() => {
    let isCurrent = true

    void getProgressSummary(progressRepository, answerHistoryRepository, now()).then(
      (loadedSummary) => { if (isCurrent) setSummary(loadedSummary) },
      () => { if (isCurrent) setError(true) },
    )

    return () => { isCurrent = false }
  }, [answerHistoryRepository, now, progressRepository])

  return <ProgressScreenContent summary={summary} hasError={error} />
}
