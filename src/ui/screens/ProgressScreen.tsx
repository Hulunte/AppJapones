import type { ProgressSummary } from '../../learning/getProgressSummary'
import { PendingReviewsIndicator } from '../components/PendingReviewsIndicator'

export type ProgressScreenProps = {
  summary: ProgressSummary
}

/** Vista pura del resumen; no accede a IndexedDB ni conserva contadores propios. */
export function ProgressScreen({ summary }: ProgressScreenProps) {
  return (
    <main>
      <p>Kanji dominados: {summary.masteredCount}</p>
      <p>Kanji en aprendizaje: {summary.learningCount}</p>
      <PendingReviewsIndicator count={summary.pendingReviewsCount} />
      <p>Errores totales: {summary.totalErrors}</p>
    </main>
  )
}
