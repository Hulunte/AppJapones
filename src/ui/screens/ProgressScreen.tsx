import type { ProgressSummary } from '../../learning/getProgressSummary'
import { PendingReviewsIndicator } from '../components/PendingReviewsIndicator'
import '../accessibility/accessibility.css'

export type ProgressScreenProps = {
  summary: ProgressSummary
}

/** Vista pura del resumen; no accede a IndexedDB ni conserva contadores propios. */
export function ProgressScreen({ summary }: ProgressScreenProps) {
  return (
    <main>
      <h1>Progreso de estudio</h1>
      <p role="status">Kanji dominados: {summary.masteredCount}</p>
      <p role="status">Kanji en aprendizaje: {summary.learningCount}</p>
      <PendingReviewsIndicator count={summary.pendingReviewsCount} />
      <p role="status">Errores totales: {summary.totalErrors}</p>
    </main>
  )
}
